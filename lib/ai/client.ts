import "server-only";
import { z } from "zod/v4";
import { serverEnv } from "../env";

/**
 * Talks to the AI provider (OpenRouter by default; any OpenAI-compatible chat completions API).
 * Callers use the neutral message shape below, so the provider can change in one place.
 */
export type ContentPart = { type: "text"; text: string } | { type: "image"; base64: string };

export interface ChatMessage {
  role: "user" | "assistant";
  content: string | ContentPart[];
}

interface Request {
  system?: string;
  messages: ChatMessage[];
  maxTokens: number;
  signal?: AbortSignal;
  /** How much the model thinks before answering. More is slower but more careful. */
  reasoning?: Reasoning;
}

export type Reasoning = "none" | "low" | "medium" | "high";

export class AiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504]);
const MAX_RETRIES = 2;

function toWire(m: ChatMessage) {
  if (typeof m.content === "string") return { role: m.role, content: m.content };
  return {
    role: m.role,
    content: m.content.map((p) =>
      p.type === "text"
        ? { type: "text", text: p.text }
        : { type: "image_url", image_url: { url: `data:image/jpeg;base64,${p.base64}` } },
    ),
  };
}

function body(req: Request, extra: Record<string, unknown>) {
  return JSON.stringify({
    model: serverEnv.model(),
    max_tokens: req.maxTokens,
    reasoning_effort: req.reasoning ?? "none",
    messages: [...(req.system ? [{ role: "system", content: req.system }] : []), ...req.messages.map(toWire)],
    ...extra,
  });
}

async function post(req: Request, extra: Record<string, unknown>): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${serverEnv.aiBaseUrl()}/chat/completions`, {
      method: "POST",
      // X-Title names the app on OpenRouter's usage page; other providers ignore it.
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${serverEnv.aiKey()}`, "X-Title": "OtterBrain" },
      body: body(req, extra),
      signal: req.signal,
    });
    if (res.ok) return res;
    if (attempt < MAX_RETRIES && RETRYABLE.has(res.status)) {
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
      continue;
    }
    // Never echo the provider's body to the client; log a short reason only.
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new AiError(`AI request failed (${res.status}): ${detail}`, res.status);
  }
}

/** Some reasoning models put their thinking inline; keep only the answer. */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

/** Pulls the JSON object out of a reply, tolerating code fences or stray text around it. */
export function extractJson(text: string): unknown {
  const clean = stripThinking(text).replace(/^```(?:json)?\s*|\s*```$/g, "");
  try {
    return JSON.parse(clean);
  } catch {
    const start = clean.indexOf("{");
    const end = clean.lastIndexOf("}");
    if (start === -1 || end <= start) throw new AiError("AI reply was not JSON");
    return JSON.parse(clean.slice(start, end + 1));
  }
}

/** Asks for a reply that matches `schema` and returns it validated. */
export async function generateJson<S extends z.ZodType>(req: Request & { schema: S }): Promise<z.infer<S>> {
  const jsonSchema = z.toJSONSchema(req.schema);
  delete (jsonSchema as { $schema?: string }).$schema;
  // Thinking is on by default for structured work (marking, writing questions).
  const res = await post({ ...req, reasoning: req.reasoning ?? serverEnv.aiReasoning() }, {
    temperature: 0.2,
    response_format: { type: "json_schema", json_schema: { name: "output", schema: jsonSchema } },
  });
  const data = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
  const choice = data.choices?.[0];
  const text = choice?.message?.content ?? "";
  const parsed = req.schema.safeParse(extractJson(text));
  if (!parsed.success) throw new AiError(`AI reply didn't match the schema (finish: ${choice?.finish_reason})`);
  return parsed.data;
}

/** Streams the reply text as it is written. */
export async function* streamText(req: Request): AsyncGenerator<string> {
  const res = await post(req, { stream: true, temperature: 0.6 });
  if (!res.body) throw new AiError("AI stream had no body");
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let inThink = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") return;
      let delta: string | undefined;
      try {
        delta = (JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] }).choices?.[0]?.delta?.content;
      } catch {
        continue;
      }
      if (!delta) continue;
      // Drop any inline <think> block a reasoning model streams before its answer.
      let out = "";
      let rest = delta;
      while (rest) {
        if (inThink) {
          const end = rest.indexOf("</think>");
          if (end === -1) break;
          inThink = false;
          rest = rest.slice(end + 8);
        } else {
          const start = rest.indexOf("<think>");
          if (start === -1) {
            out += rest;
            break;
          }
          out += rest.slice(0, start);
          inThink = true;
          rest = rest.slice(start + 7);
        }
      }
      if (out) yield out;
    }
  }
}
