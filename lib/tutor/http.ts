import { TutorError, type TutorTransport } from "./types";

interface ErrorBody {
  error?: string;
  code?: string;
}

export interface HttpTransport {
  transport: TutorTransport;
  /** Start a fresh chat on the next message. */
  reset: () => void;
}

/** Sends only the newest message; the server keeps the history for the chat. */
export function createHttpTransport(initialChatId: string | null = null): HttpTransport {
  let chatId = initialChatId;

  const transport: TutorTransport = async ({ messages, signal, onDelta }) => {
    const last = messages[messages.length - 1];
    if (!last || last.role !== "user") return;

    const res = await postStream("/api/tutor", { chatId, text: last.text, image: last.image?.base64 }, signal, onDelta);
    chatId = res.headers.get("X-Chat-Id") ?? chatId;
  };

  return {
    transport,
    reset: () => {
      chatId = null;
    },
  };
}


async function postStream(url: string, payload: unknown, signal: AbortSignal, onDelta: (t: string) => void): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    if (typeof navigator !== "undefined" && !navigator.onLine) throw new TutorError("offline", "You’re offline. Try again when you’re back.");
    throw new TutorError("server", "Kaki couldn’t be reached. Try again in a moment.");
  }

  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as ErrorBody;
    const kind = res.status === 429 ? "rate_limited" : "server";
    throw new TutorError(kind, body.error ?? "Something went wrong on our side. Try again in a moment.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    if (text) onDelta(text);
  }
  return res;
}
