import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod/v4";

vi.mock("server-only", () => ({}));
import { extractJson, generateJson, stripThinking, streamText } from "../ai/client";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("AI_API_KEY", "test-key");
  vi.stubEnv("AI_MODEL", "");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const sse = (chunks: string[]) =>
  new Response(
    new ReadableStream({
      start(c) {
        const enc = new TextEncoder();
        for (const t of chunks) c.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`));
        c.enqueue(enc.encode("data: [DONE]\n\n"));
        c.close();
      },
    }),
    { status: 200 },
  );

describe("extractJson / stripThinking", () => {
  it("reads fenced JSON and drops inline thinking", () => {
    expect(extractJson('<think>hmm</think>\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Sure! {"a":2} hope that helps')).toEqual({ a: 2 });
    expect(stripThinking("<think>x</think>Answer")).toBe("Answer");
  });
});

describe("generateJson", () => {
  const schema = z.object({ verdict: z.enum(["correct", "wrong"]), marks: z.number() });

  it("sends the default DeepSeek model, a JSON schema and images as data URLs", async () => {
    fetchMock.mockResolvedValue(json({ choices: [{ message: { content: '{"verdict":"correct","marks":2}' } }] }));
    const out = await generateJson({
      schema,
      system: "Mark it",
      maxTokens: 100,
      messages: [{ role: "user", content: [{ type: "image", base64: "AAAA" }, { type: "text", text: "Q1" }] }],
    });
    expect(out).toEqual({ verdict: "correct", marks: 2 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    const body = JSON.parse(init.body);
    expect(body.model).toBe("deepseek/deepseek-v4.1-flash-1214");
    expect(body.reasoning_effort).toBe("low");
    expect(body.messages[0]).toEqual({ role: "system", content: "Mark it" });
    expect(body.messages[1].content[0]).toEqual({ type: "image_url", image_url: { url: "data:image/jpeg;base64,AAAA" } });
    expect(body.response_format.json_schema.schema.properties.verdict.enum).toEqual(["correct", "wrong"]);
  });

  it("retries a 429, then fails on a reply that breaks the schema", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(json({ error: "slow down" }, 429))
      .mockResolvedValueOnce(json({ choices: [{ message: { content: '{"verdict":"maybe"}' } }] }));
    const p = generateJson({ schema, maxTokens: 10, messages: [{ role: "user", content: "x" }] });
    const check = expect(p).rejects.toThrow(/schema/);
    await vi.runAllTimersAsync();
    await check;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("does not retry a 401", async () => {
    fetchMock.mockResolvedValue(json({ error: "bad key" }, 401));
    await expect(generateJson({ schema, maxTokens: 10, messages: [{ role: "user", content: "x" }] })).rejects.toThrow(/401/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("streamText", () => {
  it("yields text deltas and hides a streamed <think> block", async () => {
    fetchMock.mockResolvedValue(sse(["<think>plan", "ning</think>Hel", "lo ", "Kaki"]));
    let out = "";
    for await (const t of streamText({ maxTokens: 10, messages: [{ role: "user", content: "hi" }] })) out += t;
    expect(out).toBe("Hello Kaki");
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.stream).toBe(true);
    expect(sent.reasoning_effort).toBe("none");
  });
});
