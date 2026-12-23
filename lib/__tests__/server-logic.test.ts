import { describe, expect, it } from "vitest";
import { toChatMessages, MAX_HISTORY, type StoredMessage } from "../ai/history";
import { chatTitle, isLanguage, quizPrompt, tutorSystemPrompt } from "../ai/prompts";
import { finaliseQuestions, type GeneratedQuiz } from "../quiz/generation";
import { rankTopics, summarise, percent, type TopicRow } from "../progress";
import { safeNext } from "../safe-next";
import { SUBJECTS } from "../syllabus";

describe("toChatMessages", () => {
  it("starts on a user turn and ends on a user turn", () => {
    const h: StoredMessage[] = [
      { role: "assistant", text: "orphan" },
      { role: "user", text: "hi" },
      { role: "assistant", text: "hello" },
      { role: "user", text: "help" },
    ];
    const out = toChatMessages(h);
    expect(out[0].role).toBe("user");
    expect(out[out.length - 1].role).toBe("user");
    expect(out).toHaveLength(3);
  });
  it("merges consecutive turns from the same role", () => {
    const out = toChatMessages([
      { role: "user", text: "a" },
      { role: "user", text: "b" },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].content).toHaveLength(2);
  });
  it("puts the photo before the text and fills in text for a photo alone", () => {
    const out = toChatMessages([{ role: "user", text: "", imageBase64: "AAAA" }]);
    const blocks = out[0].content as { type: string }[];
    expect(blocks.map((b) => b.type)).toEqual(["image", "text"]);
  });
  it("drops a trailing assistant turn and empty turns", () => {
    const out = toChatMessages([
      { role: "user", text: "q" },
      { role: "assistant", text: "   " },
      { role: "assistant", text: "partial" },
    ]);
    expect(out).toHaveLength(1);
  });
  it("keeps only recent history", () => {
    const many: StoredMessage[] = Array.from({ length: MAX_HISTORY + 10 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      text: `m${i}`,
    }));
    const out = toChatMessages([...many, { role: "user", text: "last" }]);
    const total = out.reduce((n, m) => n + (m.content as unknown[]).length, 0);
    expect(total).toBeLessThanOrEqual(MAX_HISTORY);
  });
  it("returns nothing without a user message", () => {
    expect(toChatMessages([{ role: "assistant", text: "x" }])).toEqual([]);
  });
});

describe("prompts", () => {
  it("names the reply language", () => {
    expect(tutorSystemPrompt("ta")).toContain("Tamil");
    expect(tutorSystemPrompt("en")).toContain("Reply in English");
  });
  it("asks for original questions on the chosen topic", () => {
    const s = SUBJECTS[0];
    const p = quizPrompt(s, s.topics[0], "challenging", 8);
    expect(p).toContain(s.topics[0].name);
    expect(p).toContain("Do not copy");
    expect(p).toContain("Challenging");
  });
  it("validates languages", () => {
    expect(isLanguage("zh")).toBe(true);
    expect(isLanguage("fr")).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });
  it("titles chats", () => {
    expect(chatTitle("  What is   2+2? ", false)).toBe("What is 2+2?");
    expect(chatTitle("", true)).toBe("Photo question");
    expect(chatTitle("", false)).toBe("New chat");
    expect(chatTitle("x".repeat(100), false).length).toBeLessThanOrEqual(60);
  });
});

describe("finaliseQuestions", () => {
  const good = {
    kind: "mcq" as const,
    id: "a",
    prompt: "Pick one",
    options: ["1", "2", "3", "4"],
    answerIndex: 1,
    explanation: "Because",
  };
  it("keeps valid questions and renumbers ids", () => {
    const raw: GeneratedQuiz = {
      questions: [good, { kind: "short", id: "b", prompt: "Type it", answers: ["5"], unit: " cm ", explanation: "e" }],
    };
    const out = finaliseQuestions(raw, 10);
    expect(out.map((q) => q.id)).toEqual(["q1", "q2"]);
    expect(out[1]).toMatchObject({ kind: "short", unit: "cm" });
  });
  it("drops broken, duplicate and ambiguous questions", () => {
    const raw: GeneratedQuiz = {
      questions: [
        good,
        { ...good, prompt: " pick ONE " },
        { ...good, prompt: "Bad index", answerIndex: 7 },
        { ...good, prompt: "Dup options", options: ["1", "1", "2", "3"] },
        { kind: "short", id: "c", prompt: "No answers", answers: [], explanation: "e" },
        { kind: "mcq", id: "d", prompt: "No options", explanation: "e" },
      ],
    };
    expect(finaliseQuestions(raw, 10)).toHaveLength(1);
  });
  it("caps the number of questions", () => {
    const raw: GeneratedQuiz = { questions: Array.from({ length: 12 }, (_, i) => ({ ...good, prompt: `P${i}` })) };
    expect(finaliseQuestions(raw, 8)).toHaveLength(8);
  });
});

describe("progress", () => {
  const rows: TopicRow[] = [
    { subject: "maths", topic: "ratio", answered: 10, correct: 4, lastPractised: "2026-12-01" },
    { subject: "maths", topic: "fractions", answered: 10, correct: 9, lastPractised: "2026-12-10" },
    { subject: "maths", topic: "percentage", answered: 10, correct: 6, lastPractised: "2026-12-05" },
    { subject: "maths", topic: "decimals", answered: 2, correct: 0, lastPractised: "2026-12-11" },
    { subject: "maths", topic: "unknown-topic", answered: 5, correct: 1, lastPractised: "2026-12-11" },
  ];
  it("puts the weakest judged topics first and skips unknown topics", () => {
    const ranked = rankTopics(rows);
    expect(ranked.map((r) => r.topic)).toEqual(["ratio", "percentage", "decimals", "fractions"]);
    expect(ranked.find((r) => r.topic === "decimals")?.needsWork).toBe(false);
  });
  it("summarises", () => {
    const s = summarise([], rows.slice(0, 2));
    expect(s.answered).toBe(20);
    expect(s.accuracy).toBeCloseTo(13 / 20);
    expect(summarise([], []).accuracy).toBeNull();
    expect(percent(0.656)).toBe("66%");
  });
});

describe("safeNext", () => {
  it("allows same-site paths only", () => {
    expect(safeNext("/practice?x=1")).toBe("/practice?x=1");
    expect(safeNext("//evil.com")).toBe("/learn");
    expect(safeNext("/\\evil.com")).toBe("/learn");
    expect(safeNext("https://evil.com")).toBe("/learn");
    expect(safeNext(null)).toBe("/learn");
  });
});
