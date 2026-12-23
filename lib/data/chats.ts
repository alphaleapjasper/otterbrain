import "server-only";
import { createUserClient } from "../supabase/server";
import type { ChatMessage } from "../tutor/types";
import type { ChatSummary } from "@/components/tutor/chat-history-sheet";

const SIGNED_URL_SECONDS = 60 * 60;

export async function listRecentChats(limit = 30): Promise<ChatSummary[]> {
  const supabase = await createUserClient();
  const { data } = await supabase
    .from("chats")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((c) => ({ id: c.id as string, title: c.title as string, updatedAt: c.updated_at as string }));
}

/** Messages of one chat, readable only by its owner (RLS). Photos get short-lived URLs. */
export async function loadChat(chatId: string): Promise<ChatMessage[] | null> {
  const supabase = await createUserClient();
  const { data: chat } = await supabase.from("chats").select("id").eq("id", chatId).maybeSingle();
  if (!chat) return null;
  const { data: rows } = await supabase
    .from("chat_messages")
    .select("id, role, text, image_path")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true })
    .limit(200);
  const list = rows ?? [];
  const paths = list.map((r) => r.image_path as string | null).filter((p): p is string => Boolean(p));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("homework").createSignedUrls(paths, SIGNED_URL_SECONDS);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return list.map((r) => {
    const path = r.image_path as string | null;
    const src = path ? urls.get(path) : undefined;
    return {
      id: r.id as string,
      role: r.role as ChatMessage["role"],
      text: r.text as string,
      ...(src ? { image: { id: r.id as string, src, base64: "", width: 600, height: 800 } } : {}),
    };
  });
}
