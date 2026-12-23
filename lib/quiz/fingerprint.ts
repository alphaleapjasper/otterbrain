import { createHash } from "node:crypto";

/** Same question text, same fingerprint: used to keep the bank and review list free of repeats. */
export function fingerprint(subject: string, topic: string, prompt: string): string {
  const text = prompt.toLowerCase().replace(/\s+/g, " ").trim();
  return createHash("sha256").update(`${subject}|${topic}|${text}`).digest("hex").slice(0, 40);
}
