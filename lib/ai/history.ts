import type { ChatMessage, ContentPart } from "./client";

export interface StoredMessage {
  role: "user" | "assistant";
  text: string;
  /** Base64 JPEG, only for recent messages that had a photo. */
  imageBase64?: string;
}

export const MAX_HISTORY = 20;

/**
 * Turns stored chat rows into chat turns: keeps the most recent
 * messages, starts on a user turn, merges consecutive turns from one role,
 * and drops empty ones.
 */
export function toChatMessages(history: readonly StoredMessage[]): ChatMessage[] {
  const recent = history.slice(-MAX_HISTORY);
  const firstUser = recent.findIndex((m) => m.role === "user");
  if (firstUser === -1) return [];

  const out: { role: "user" | "assistant"; content: ContentPart[] }[] = [];
  for (const m of recent.slice(firstUser)) {
    const blocks: ContentPart[] = [];
    if (m.imageBase64) {
      blocks.push({ type: "image", base64: m.imageBase64 });
    }
    const text = m.text.trim() || (m.imageBase64 ? "Please help me with the question in this photo." : "");
    if (text) blocks.push({ type: "text", text });
    if (blocks.length === 0) continue;

    const last = out[out.length - 1];
    if (last && last.role === m.role) {
      out[out.length - 1] = { role: last.role, content: [...last.content, ...blocks] };
    } else {
      out.push({ role: m.role, content: blocks });
    }
  }
  // The API needs the conversation to end on the user's turn.
  while (out.length && out[out.length - 1].role !== "user") out.pop();
  return out;
}
