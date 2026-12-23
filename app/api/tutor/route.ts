import { z } from "zod";
import { streamText } from "@/lib/ai/client";
import { chatTitle, isLanguage, tutorSystemPrompt, type Language } from "@/lib/ai/prompts";
import { MAX_HISTORY, toChatMessages, type StoredMessage } from "@/lib/ai/history";
import { fail, guard, isFailure } from "@/lib/api/guard";
import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_IMAGE_BASE64 = 7_000_000; // ~5 MB decoded
const IMAGES_IN_CONTEXT = 3;

const bodySchema = z.object({
  chatId: z.uuid().nullable(),
  text: z.string().max(2000),
  image: z
    .string()
    .max(MAX_IMAGE_BASE64)
    .regex(/^[A-Za-z0-9+/=]+$/)
    .optional(),
});

interface Row {
  role: "user" | "assistant";
  text: string;
  image_path: string | null;
}

export async function POST(req: Request): Promise<Response> {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "That message couldn't be sent.", 400);
  const { chatId: givenChatId, text, image } = parsed.data;
  if (!text.trim() && !image) return fail("bad_request", "Type a question or add a photo.", 400);

  const g = await guard(true);
  if (isFailure(g)) return g;
  const { user, admin } = g;

  // Resolve or create the chat, always scoped to this user.
  let chatId = givenChatId;
  if (chatId) {
    const { data } = await admin.from("chats").select("id").eq("id", chatId).eq("user_id", user.id).maybeSingle();
    if (!data) return fail("not_found", "That chat no longer exists.", 404);
  } else {
    const { data, error } = await admin
      .from("chats")
      .insert({ user_id: user.id, title: chatTitle(text, Boolean(image)) })
      .select("id")
      .single();
    if (error || !data) return serverError("create chat", error?.message);
    chatId = data.id as string;
  }

  let imagePath: string | null = null;
  if (image) {
    imagePath = `${user.id}/${chatId}/${crypto.randomUUID()}.jpg`;
    const { error } = await admin.storage
      .from("homework")
      .upload(imagePath, Buffer.from(image, "base64"), { contentType: "image/jpeg" });
    if (error) return serverError("upload photo", error.message);
  }

  const { error: insertError } = await admin
    .from("chat_messages")
    .insert({ chat_id: chatId, user_id: user.id, role: "user", text: text.trim(), image_path: imagePath });
  if (insertError) return serverError("save message", insertError.message);

  const [history, language] = await Promise.all([loadHistory(admin, chatId), loadLanguage(admin, user.id)]);
  const messages = toChatMessages(history);
  if (messages.length === 0) return fail("bad_request", "That message couldn't be sent.", 400);

  const abort = new AbortController();
  req.signal.addEventListener("abort", () => abort.abort());
  const stream = streamText({ system: tutorSystemPrompt(language), messages, maxTokens: 1500, signal: abort.signal })[Symbol.asyncIterator]();

  // Wait for the first piece before answering, so a failed AI call becomes a clear error
  // instead of a broken stream (which the browser reports as being offline).
  let first: IteratorResult<string>;
  try {
    first = await stream.next();
  } catch (e) {
    console.error("tutor AI unavailable", e instanceof Error ? e.message : e);
    return fail("server", "Kaki can’t answer right now. The AI service isn’t responding, so please try again later.", 503);
  }

  const encoder = new TextEncoder();
  const savedChatId = chatId;
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let reply = "";
      try {
        for (let r = first; !r.done; r = await stream.next()) {
          reply += r.value;
          controller.enqueue(encoder.encode(r.value));
        }
      } catch (e) {
        if (!abort.signal.aborted) {
          console.error("tutor stream failed", e instanceof Error ? e.message : e);
          controller.error(e);
          return;
        }
      } finally {
        if (reply.trim()) {
          await admin
            .from("chat_messages")
            .insert({ chat_id: savedChatId, user_id: user.id, role: "assistant", text: reply });
          await admin.from("chats").update({ updated_at: new Date().toISOString() }).eq("id", savedChatId);
        }
      }
      try {
        controller.close();
      } catch {
        // Already closed because the student stopped the answer.
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Chat-Id": savedChatId,
    },
  });
}

async function loadHistory(admin: SupabaseClient, chatId: string): Promise<StoredMessage[]> {
  const { data } = await admin
    .from("chat_messages")
    .select("role, text, image_path")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: false })
    .limit(MAX_HISTORY);
  const rows = ((data ?? []) as Row[]).reverse();

  // Attach only the most recent photos to keep requests small.
  const withImages = new Set(
    rows
      .map((r, i) => (r.image_path ? i : -1))
      .filter((i) => i >= 0)
      .slice(-IMAGES_IN_CONTEXT),
  );
  return Promise.all(
    rows.map(async (r, i): Promise<StoredMessage> => {
      if (!r.image_path || !withImages.has(i)) return { role: r.role, text: r.text };
      const { data: file } = await admin.storage.from("homework").download(r.image_path);
      if (!file) return { role: r.role, text: r.text };
      return { role: r.role, text: r.text, imageBase64: Buffer.from(await file.arrayBuffer()).toString("base64") };
    }),
  );
}

async function loadLanguage(admin: SupabaseClient, userId: string): Promise<Language> {
  const { data } = await admin.from("profiles").select("tutor_language").eq("id", userId).maybeSingle();
  const v = data?.tutor_language;
  return isLanguage(v) ? v : "en";
}

function serverError(step: string, detail?: string): Response {
  console.error(`tutor: ${step} failed`, detail);
  return fail("server", "Something went wrong on our side. Try again in a moment.", 500);
}
