import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase, type FakeDb } from "./fake-supabase";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: null };
const OTHER = "99999999-9999-4999-8999-999999999999";
const PAPER = "sample-p6-maths-sa2-mangrove";
const ATTEMPT = "33333333-3333-4333-8333-333333333333";
const JPEG = "/9j/4AAQSkZJRgABAQAAAQABAAD";

let db: FakeDb;
let configured = true;
let started = 0;

vi.mock("@/lib/env", () => ({
  isConfigured: () => configured,
  serverEnv: { dailyAiLimit: () => 60, model: () => "test-model" },
}));
vi.mock("@/lib/supabase/server", () => ({
  getUser: async () => USER,
  createAdminClient: () => fakeSupabase(db),
}));
const parseMock = vi.fn();
vi.mock("@/lib/ai/client", () => ({ generateJson: (...a: unknown[]) => parseMock(...a) }));

const post = (body: unknown) => new Request("http://test/api", { method: "POST", body: JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;

beforeEach(() => {
  configured = true;
  started = 0;
  parseMock.mockReset();
  db = {
    tables: {
      paper_attempts: [{ id: ATTEMPT, user_id: USER.id, paper_id: PAPER, finished_at: null }],
      paper_marks: [],
    },
    rpc: {
      start_paper_attempt: () => {
        started += 1;
        return started <= 3 ? crypto.randomUUID() : null;
      },
    },
  };
});

describe("POST /api/papers/attempts", () => {
  it("starts attempts up to the daily limit", async () => {
    const { POST } = await import("../papers/attempts/route");
    for (let i = 0; i < 3; i++) expect((await POST(post({ paperId: PAPER }))).status).toBe(200);
    const res = await POST(post({ paperId: PAPER }));
    expect(res.status).toBe(429);
  });

  it("rejects unknown and coming-soon papers", async () => {
    const { POST } = await import("../papers/attempts/route");
    expect((await POST(post({ paperId: "nope-paper" }))).status).toBe(404);
    expect((await POST(post({ paperId: "otterbay-p6-maths-prelim-2024" }))).status).toBe(404);
  });

  it("returns a demo attempt when the app isn't connected", async () => {
    configured = false;
    const { POST } = await import("../papers/attempts/route");
    const body = await (await POST(post({ paperId: PAPER }))).json();
    expect(body.data).toEqual({ attemptId: "demo", demo: true });
  });
});

describe("POST /api/papers/attempts/[id]/mark", () => {
  it("marks bubbled MCQs by key without calling the AI, once", async () => {
    const { POST } = await import("../papers/attempts/[id]/mark/route");
    const r1 = await (await POST(post({ paperId: PAPER, n: "3", answer: { choice: 1 } }), ctx(ATTEMPT))).json();
    expect(r1.data).toMatchObject({ verdict: "correct", marksAwarded: 1, by: "key" });
    const r2 = await (await POST(post({ paperId: PAPER, n: "3", answer: { choice: 2 } }), ctx(ATTEMPT))).json();
    expect(r2.data.verdict).toBe("correct");
    expect(parseMock).not.toHaveBeenCalled();
    expect(db.tables.paper_marks).toHaveLength(1);
  });

  it("without accounts, gives sample marks only for the demo attempt", async () => {
    configured = false;
    const { POST } = await import("../papers/attempts/[id]/mark/route");
    const body = { paperId: PAPER, n: "19", answer: { onPaper: true }, image: JPEG };
    expect((await POST(post(body), ctx(ATTEMPT))).status).toBe(404);
    expect((await (await POST(post(body), ctx("demo"))).json()).data.by).toBe("demo");
    expect(parseMock).not.toHaveBeenCalled();
  });

  it("asks the AI for handwriting and clamps its marks", async () => {
    parseMock.mockResolvedValue({ studentAnswer: "54", verdict: "partial", marksAwarded: 7, explanation: "Steps", whyWrong: "x", tip: "t" });
    const { POST } = await import("../papers/attempts/[id]/mark/route");
    const res = await (await POST(post({ paperId: PAPER, n: "19", answer: { onPaper: true }, image: JPEG }), ctx(ATTEMPT))).json();
    expect(res.data).toMatchObject({ by: "ai", marks: 3, marksAwarded: 3, verdict: "correct", correctAnswer: "54" });
    const sent = parseMock.mock.calls[0][0];
    expect(sent.messages[0].content[0].type).toBe("image");
  });

  it("refuses other students' attempts, unknown questions and bad images", async () => {
    db.tables.paper_attempts[0].user_id = OTHER;
    const { POST } = await import("../papers/attempts/[id]/mark/route");
    expect((await POST(post({ paperId: PAPER, n: "1", answer: { choice: 4 } }), ctx(ATTEMPT))).status).toBe(404);
    db.tables.paper_attempts[0].user_id = USER.id;
    expect((await POST(post({ paperId: PAPER, n: "99" }), ctx(ATTEMPT))).status).toBe(404);
    expect((await POST(post({ paperId: PAPER, n: "1", image: "not-a-jpeg" }), ctx(ATTEMPT))).status).toBe(400);
  });

  it("never sends the answer key back for a question that wasn't marked by key", async () => {
    parseMock.mockRejectedValue(new Error("down"));
    const { POST } = await import("../papers/attempts/[id]/mark/route");
    const res = await POST(post({ paperId: PAPER, n: "21", answer: { text: "200" } }), ctx(ATTEMPT));
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain("300");
  });

  it("stops marking once the paper is finished", async () => {
    db.tables.paper_attempts[0].finished_at = "2026-12-20T00:00:00Z";
    const { POST } = await import("../papers/attempts/[id]/mark/route");
    expect((await POST(post({ paperId: PAPER, n: "1", answer: { choice: 4 } }), ctx(ATTEMPT))).status).toBe(409);
  });
});

describe("POST /api/papers/attempts/[id]/finish", () => {
  it("scores from the stored marks, not from the browser", async () => {
    db.tables.paper_marks.push({ attempt_id: ATTEMPT, q: "1", marks_awarded: 1 }, { attempt_id: ATTEMPT, q: "19", marks_awarded: 2 });
    const { POST } = await import("../papers/attempts/[id]/finish/route");
    const body = await (await POST(post({ paperId: PAPER, seconds: 1200 }), ctx(ATTEMPT))).json();
    expect(body.data.score).toMatchObject({ awarded: 3, total: 40 });
    expect(db.tables.paper_attempts[0]).toMatchObject({ awarded: 3, percent: 8, seconds: 1200 });
  });
});
