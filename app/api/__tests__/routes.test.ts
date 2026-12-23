import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase, type FakeDb } from "./fake-supabase";
import { INITIAL_STATE } from "@/lib/game/state";
import type { Question } from "@/lib/quiz/schema";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "parent@example.com" };
const QUIZ_ID = "22222222-2222-4222-8222-222222222222";

let db: FakeDb;
let signedIn = true;
let configured = true;
let usage = 0;
const LIMIT = 3;

vi.mock("@/lib/env", () => ({
  isConfigured: () => configured,
  serverEnv: { dailyAiLimit: () => LIMIT, model: () => "test-model" },
}));
vi.mock("@/lib/supabase/server", () => ({
  getUser: async () => (signedIn ? USER : null),
  createAdminClient: () => fakeSupabase(db),
  createUserClient: async () => ({ auth: { signOut: async () => ({}) } }),
}));

// Work scheduled for after the response runs here straight away; `settled()` waits for it.
let background: Promise<unknown>[] = [];
const settled = async () => {
  while (background.length) await Promise.all(background.splice(0));
};
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (work: () => unknown) => void background.push(Promise.resolve().then(work)),
}));

const parseMock = vi.fn();
vi.mock("@/lib/ai/client", () => ({
  generateJson: (...a: unknown[]) => parseMock(...a),
}));

const KEY: Question[] = [
  { kind: "mcq", id: "q1", prompt: "2+2?", options: ["3", "4", "5"], answerIndex: 1, explanation: "Add." },
  { kind: "short", id: "q2", prompt: "10-3?", answers: ["7"], explanation: "Subtract." },
];

function post(body: unknown): Request {
  return new Request("http://test/api", { method: "POST", body: JSON.stringify(body) });
}

beforeEach(() => {
  signedIn = true;
  configured = true;
  usage = 0;
  parseMock.mockReset();
  background = [];
  db = {
    tables: {
      quizzes: [{ id: QUIZ_ID, user_id: USER.id, total: 2, correct: 0, completed_at: null, subject: "maths", topic: "ratio" }],
      quiz_keys: [{ quiz_id: QUIZ_ID, questions: KEY }],
      quiz_answers: [],
    },
    rpc: {
      consume_ai_request: () => {
        usage += 1;
        return usage <= LIMIT;
      },
      draw_bank_questions: () => [],
      count_unseen_questions: () => 0,
      claim_bank_refill: () => false,
    },
  };
});

describe("POST /api/quiz/answer", () => {
  it("marks against the server-side key and completes the set", async () => {
    const { POST } = await import("../quiz/answer/route");
    const r1 = await (await POST(post({ quizId: QUIZ_ID, questionId: "q1", response: { kind: "mcq", choice: 1 } }))).json();
    expect(r1).toMatchObject({ success: true, data: { correct: true, correctAnswer: "4" } });

    const r2 = await (await POST(post({ quizId: QUIZ_ID, questionId: "q2", response: { kind: "short", text: "8" } }))).json();
    expect(r2.data).toEqual({ correct: false, again: true });

    const quiz = db.tables.quizzes[0];
    expect(quiz.correct).toBe(1);
    expect(quiz.completed_at).toBeTruthy();
  });

  it("never gives the answer away on a first miss", async () => {
    const { POST } = await import("../quiz/answer/route");
    const first = await (await POST(post({ quizId: QUIZ_ID, questionId: "q1", response: { kind: "mcq", choice: 0 } }))).json();
    expect(first.data).toEqual({ correct: false, again: true });
  });

  it("marks a second go for the student but scores only the first", async () => {
    const { POST } = await import("../quiz/answer/route");
    await POST(post({ quizId: QUIZ_ID, questionId: "q1", response: { kind: "mcq", choice: 0 } }));
    const second = await (await POST(post({ quizId: QUIZ_ID, questionId: "q1", response: { kind: "mcq", choice: 1 } }))).json();
    expect(second.data).toMatchObject({ correct: true, correctAnswer: "4", explanation: "Add." });
    expect(db.tables.quiz_answers).toHaveLength(1);
    expect(db.tables.quizzes[0].correct).toBe(0);
  });

  it("refuses another user's quiz", async () => {
    db.tables.quizzes[0].user_id = "someone-else";
    const { POST } = await import("../quiz/answer/route");
    const res = await POST(post({ quizId: QUIZ_ID, questionId: "q1", response: { kind: "mcq", choice: 1 } }));
    expect(res.status).toBe(404);
  });

  it("rejects bad input and signed-out users", async () => {
    const { POST } = await import("../quiz/answer/route");
    expect((await POST(post({ quizId: "nope", questionId: "q1" }))).status).toBe(400);
    signedIn = false;
    expect((await POST(post({ quizId: QUIZ_ID, questionId: "q1", response: { kind: "mcq", choice: 1 } }))).status).toBe(401);
  });

  it("reports when services are not configured", async () => {
    configured = false;
    const { POST } = await import("../quiz/answer/route");
    const res = await POST(post({ quizId: QUIZ_ID, questionId: "q1", response: { kind: "mcq", choice: 1 } }));
    expect(res.status).toBe(503);
  });
});

describe("POST /api/quiz/generate", () => {
  const generated = {
    questions: Array.from({ length: 9 }, (_, i) => ({
      kind: "mcq",
      id: `x${i}`,
      prompt: `Question ${i}`,
      options: ["a", "b", "c", "d"],
      answerIndex: 2,
      explanation: "because",
    })),
  };

  it("stores answers separately and returns questions without them", async () => {
    parseMock.mockResolvedValue(generated);
    const { POST } = await import("../quiz/generate/route");
    const res = await POST(post({ subject: "maths", topic: "ratio", difficulty: "standard" }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.questions).toHaveLength(8);
    expect(JSON.stringify(json.data.questions)).not.toContain("answerIndex");
    expect(db.tables.quiz_keys.at(-1)?.questions).toHaveLength(8);
  });

  it("rejects topics outside the syllabus without spending a request", async () => {
    const { POST } = await import("../quiz/generate/route");
    const res = await POST(post({ subject: "maths", topic: "calculus", difficulty: "standard" }));
    expect(res.status).toBe(400);
    expect(usage).toBe(0);
  });

  it("enforces the daily limit", async () => {
    parseMock.mockResolvedValue(generated);
    const { POST } = await import("../quiz/generate/route");
    for (let i = 0; i < LIMIT; i++) await POST(post({ subject: "maths", topic: "ratio", difficulty: "standard" }));
    const res = await POST(post({ subject: "maths", topic: "ratio", difficulty: "standard" }));
    expect(res.status).toBe(429);
  });

  it("fails cleanly when too few questions are usable", async () => {
    parseMock.mockResolvedValue({ questions: generated.questions.slice(0, 2) });
    const { POST } = await import("../quiz/generate/route");
    const res = await POST(post({ subject: "maths", topic: "ratio", difficulty: "standard" }));
    expect(res.status).toBe(502);
  });

  it("fails cleanly when the model call throws", async () => {
    parseMock.mockRejectedValue(new Error("overloaded"));
    const { POST } = await import("../quiz/generate/route");
    const res = await POST(post({ subject: "maths", topic: "ratio", difficulty: "standard" }));
    expect(res.status).toBe(502);
  });
});

describe("question bank", () => {
  const slot = { subject: "maths", topic: "ratio", difficulty: "standard" };
  const bankQuestion = (i: number): Question => ({ kind: "short", id: "x", prompt: `Banked ${i}`, answers: ["7"], explanation: "Because.", hint: "Think of units." });

  it("serves checked questions without spending an AI request", async () => {
    db.rpc.draw_bank_questions = (args) => Array.from({ length: Number(args.p_limit) }, (_, i) => ({ id: crypto.randomUUID(), question: bankQuestion(i) }));
    db.rpc.count_unseen_questions = () => 50;
    const { POST } = await import("../quiz/generate/route");
    const json = await (await POST(post({ ...slot, count: 6 }))).json();
    await settled();
    expect(json.data.questions).toHaveLength(6);
    expect(json.data.questions.map((q: { id: string }) => q.id)).toEqual(["q1", "q2", "q3", "q4", "q5", "q6"]);
    expect(json.data.questions[0].hint).toBe("Think of units.");
    expect(JSON.stringify(json)).not.toContain("Because.");
    expect(usage).toBe(0);
    expect(parseMock).not.toHaveBeenCalled();
  });

  it("only banks questions a second solve agrees with", async () => {
    const written = Array.from({ length: 6 }, (_, i) => ({ kind: "short", id: `w${i}`, prompt: `Fresh ${i}`, answers: [String(i)], explanation: "Work it out." }));
    parseMock.mockResolvedValueOnce({ questions: written }).mockResolvedValueOnce({
      answers: [
        { id: "q1", answer: "0", sound: true },
        { id: "q2", answer: "999", sound: true },
        { id: "q3", answer: "2", sound: false },
        { id: "[q4]", answer: "3", sound: true },
      ],
    });
    const { POST } = await import("../quiz/generate/route");
    const res = await POST(post({ ...slot, count: 6 }));
    await settled();
    expect(res.status).toBe(200);
    expect(usage).toBe(1);
    expect(db.tables.question_bank.map((r) => (r.question as Question).prompt)).toEqual(["Fresh 0", "Fresh 3"]);
    expect(db.tables.question_seen).toHaveLength(2);
  });

  it("asks the bank for the student's own level", async () => {
    let asked: unknown;
    db.rpc.draw_bank_questions = (args) => {
      asked = args.p_grade;
      return Array.from({ length: Number(args.p_limit) }, (_, i) => ({ id: crypto.randomUUID(), question: bankQuestion(i) }));
    };
    const { POST } = await import("../quiz/generate/route");
    await POST(post({ ...slot, count: 6, grade: "P5" }));
    expect(asked).toBe("P5");
    expect((await POST(post({ ...slot, grade: "P4" }))).status).toBe(400);
  });

  it("refuses a set size outside what lessons use", async () => {
    const { POST } = await import("../quiz/generate/route");
    expect((await POST(post({ ...slot, count: 40 }))).status).toBe(400);
  });

  it("warms the next lesson only when stock is low", async () => {
    const { POST } = await import("../quiz/warm/route");
    db.rpc.count_unseen_questions = () => 12;
    expect((await (await POST(post(slot))).json()).data).toEqual({ ready: true });
    expect(usage).toBe(0);
    db.rpc.count_unseen_questions = () => 2;
    expect((await (await POST(post(slot))).json()).data).toEqual({ ready: false });
    expect(usage).toBe(1);
  });
});

describe("second catch", () => {
  it("remembers a missed question, but not a right one", async () => {
    const { POST } = await import("../quiz/answer/route");
    await POST(post({ quizId: QUIZ_ID, questionId: "q1", response: { kind: "mcq", choice: 0 } }));
    await POST(post({ quizId: QUIZ_ID, questionId: "q2", response: { kind: "short", text: "7" } }));
    await settled();
    expect(db.tables.review_items).toHaveLength(1);
    expect(db.tables.review_items[0]).toMatchObject({ user_id: USER.id, subject: "maths", topic: "ratio", box: 0, misses: 1 });
  });

  it("hides the answer, then moves the schedule once per due day", async () => {
    const id = "33333333-3333-4333-8333-333333333333";
    db.tables.review_items = [{ id, user_id: USER.id, subject: "maths", topic: "ratio", question: KEY[1], box: 0, misses: 1, due_on: "2020-01-01", caught_at: null }];
    const list = await (await (await import("../review/route")).POST()).json();
    expect(list.data.items[0].question).toEqual({ kind: "short", id, prompt: "10-3?" });

    const { POST } = await import("../review/answer/route");
    const body = { itemId: id, response: { kind: "short", text: "7" } };
    expect((await (await POST(post(body))).json()).data.correct).toBe(true);
    expect(db.tables.review_items[0]).toMatchObject({ box: 1, caught_at: null });
    await POST(post(body));
    expect(db.tables.review_items[0].box).toBe(1);
  });

  it("won't mark another student's question", async () => {
    const id = "33333333-3333-4333-8333-333333333333";
    db.tables.review_items = [{ id, user_id: "someone-else", question: KEY[1], box: 0, misses: 1, due_on: "2020-01-01" }];
    const { POST } = await import("../review/answer/route");
    expect((await POST(post({ itemId: id, response: { kind: "short", text: "7" } }))).status).toBe(404);
  });
});

describe("POST /api/game", () => {
  it("saves, then joins a second device without losing progress", async () => {
    const { POST } = await import("../game/route");
    await POST(post({ state: { ...INITIAL_STATE, xp: 120, path: { "maths:ratio": 2 }, savedAt: 10 } }));
    const res = await (await POST(post({ state: { ...INITIAL_STATE, xp: 80, path: { "maths:algebra": 1 }, savedAt: 20 } }))).json();
    expect(res.data.state).toMatchObject({ xp: 120, path: { "maths:ratio": 2, "maths:algebra": 1 } });
    expect(db.tables.game_states).toHaveLength(1);
    expect(db.tables.game_states[0].rev).toBe(2);
  });
  it("returns the saved copy to a new device", async () => {
    db.tables.game_states = [{ user_id: USER.id, state: { ...INITIAL_STATE, xp: 77 }, rev: 3 }];
    const { POST } = await import("../game/route");
    const res = await (await POST(post({ state: null }))).json();
    expect(res.data).toMatchObject({ userId: USER.id, state: { xp: 77 } });
  });
  it("rejects made-up progress", async () => {
    const { POST } = await import("../game/route");
    expect((await POST(post({ state: { ...INITIAL_STATE, xp: "lots" } }))).status).toBe(400);
  });
});

describe("POST /api/account/delete", () => {
  it("needs the account's own email", async () => {
    const { POST } = await import("../account/delete/route");
    expect((await POST(post({ email: "other@example.com" }))).status).toBe(400);
    signedIn = false;
    expect((await POST(post({ email: USER.email }))).status).toBe(401);
  });
});
