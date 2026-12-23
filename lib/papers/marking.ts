import { z } from "zod";
import { shortAnswerMatches } from "../quiz/mark";
import type { QuestionKey } from "./schema";

/** What the student gave for one question on the answer sheet. */
export const answerSchema = z.object({
  choice: z.number().int().min(1).max(5).optional(),
  text: z.string().max(600).optional(),
  /** The student says the answer is written on the page itself. */
  onPaper: z.boolean().optional(),
});
export type Answer = z.infer<typeof answerSchema>;

export const VERDICTS = ["correct", "partial", "wrong", "blank"] as const;
export type Verdict = (typeof VERDICTS)[number];

/** Feedback written by the AI marker (or the demo marker). */
export const aiMarkSchema = z.object({
  studentAnswer: z.string().max(400),
  verdict: z.enum(VERDICTS),
  marksAwarded: z.number().min(0).max(10),
  explanation: z.string().min(1).max(2000),
  whyWrong: z.string().max(1200).optional().default(""),
  tip: z.string().max(400).optional().default(""),
});
export type AiMark = z.infer<typeof aiMarkSchema>;

export interface MarkResult {
  n: string;
  marks: number;
  marksAwarded: number;
  verdict: Verdict;
  studentAnswer: string;
  correctAnswer: string;
  explanation: string;
  whyWrong: string;
  tip: string;
  /** "key": checked against the answer key by code. "ai": read by Kaki. "demo": sample feedback. */
  by: "key" | "ai" | "demo";
}

export const alternatives = (answer: string): string[] =>
  answer
    .split("|")
    .map((a) => a.trim())
    .filter(Boolean);

export function displayAnswer(q: Pick<QuestionKey, "kind" | "answer">): string {
  const first = alternatives(q.answer)[0] ?? q.answer;
  return q.kind === "mcq" ? `(${first})` : first;
}

export function hasAnswer(a: Answer | undefined): boolean {
  return Boolean(a && (a.choice !== undefined || a.text?.trim() || a.onPaper));
}

/**
 * Marks what code can mark for sure: a bubbled MCQ choice, a blank answer, or
 * a typed short answer that matches the key. Returns null when Kaki has to read
 * the student's writing (anything on the page, open questions, near misses).
 */
export function markByKey(q: QuestionKey, a: Answer | undefined, hasInk: boolean): MarkResult | null {
  const base = {
    n: q.n,
    marks: q.marks,
    correctAnswer: displayAnswer(q),
    explanation: q.working ?? "",
    whyWrong: "",
    tip: "",
    by: "key" as const,
  };
  if (!hasAnswer(a) && !hasInk) {
    return { ...base, marksAwarded: 0, verdict: "blank", studentAnswer: "" };
  }
  if (q.kind === "mcq" && a?.choice !== undefined) {
    const right = String(a.choice) === q.answer;
    return {
      ...base,
      marksAwarded: right ? q.marks : 0,
      verdict: right ? "correct" : "wrong",
      studentAnswer: `(${a.choice})`,
    };
  }
  if (q.kind === "short" && a?.text?.trim() && shortAnswerMatches(a.text, alternatives(q.answer))) {
    return { ...base, marksAwarded: q.marks, verdict: "correct", studentAnswer: a.text.trim() };
  }
  return null;
}

/** Keeps AI-awarded marks whole or half, inside 0..marks, and consistent with the verdict. */
export function clampMark(q: Pick<QuestionKey, "marks">, ai: AiMark): AiMark {
  const halves = Math.round(ai.marksAwarded * 2) / 2;
  let awarded = Math.min(q.marks, Math.max(0, halves));
  let verdict = ai.verdict;
  if (verdict === "blank" || verdict === "wrong") awarded = 0;
  if (verdict === "correct") awarded = q.marks;
  if (verdict === "partial" && (awarded === 0 || awarded === q.marks)) verdict = awarded === 0 ? "wrong" : "correct";
  return { ...ai, marksAwarded: awarded, verdict };
}

export function fromAi(q: QuestionKey, ai: AiMark, by: "ai" | "demo" = "ai"): MarkResult {
  const m = clampMark(q, ai);
  return {
    n: q.n,
    marks: q.marks,
    marksAwarded: m.marksAwarded,
    verdict: m.verdict,
    studentAnswer: m.studentAnswer,
    correctAnswer: displayAnswer(q),
    explanation: m.explanation || q.working || "",
    whyWrong: m.whyWrong,
    tip: m.tip,
    by,
  };
}

/**
 * Demo marker for when the app has no AI key: fair to what it can check and
 * honest that it is a sample for the rest.
 */
export function markDemo(q: QuestionKey, a: Answer | undefined, hasInk: boolean): MarkResult {
  const sure = markByKey(q, a, hasInk);
  if (sure) {
    if (sure.verdict === "wrong") {
      return { ...sure, whyWrong: "Check each option against the question again. The working below shows how to get there." };
    }
    return sure;
  }
  const typed = a?.text?.trim() ?? "";
  if (q.kind === "short" && typed) {
    return fromAi(
      q,
      {
        studentAnswer: typed,
        verdict: "wrong",
        marksAwarded: 0,
        explanation: q.working ?? "",
        whyWrong: `Your answer doesn't match the expected answer ${displayAnswer(q)}. Compare your steps with the working below.`,
        tip: "Write units when the question asks for them, and check your final step.",
      },
      "demo",
    );
  }
  return fromAi(
    q,
    {
      studentAnswer: typed || "Written on the paper",
      verdict: "partial",
      marksAwarded: Math.floor(q.marks / 2),
      explanation: q.working ?? "",
      whyWrong: "Demo mode can't read handwriting yet, so this mark is only a sample. Compare your working with the model answer.",
      tip: "Once Kaki is connected, it will read your working and give method marks.",
    },
    "demo",
  );
}

export interface PaperScore {
  awarded: number;
  total: number;
  percent: number;
  bySection: { title: string; awarded: number; total: number }[];
}

export function scorePaper(
  questions: readonly Pick<QuestionKey, "n" | "marks">[],
  sections: readonly { title: string; from: string; to: string }[],
  results: readonly Pick<MarkResult, "n" | "marksAwarded">[],
): PaperScore {
  const got = new Map(results.map((r) => [r.n, r.marksAwarded]));
  const total = questions.reduce((s, q) => s + q.marks, 0);
  const awarded = questions.reduce((s, q) => s + (got.get(q.n) ?? 0), 0);
  const order = questions.map((q) => q.n);
  const bySection = sections.map((sec) => {
    const from = order.indexOf(sec.from);
    const to = order.indexOf(sec.to);
    const inSec = from >= 0 && to >= from ? questions.slice(from, to + 1) : [];
    return {
      title: sec.title,
      total: inSec.reduce((s, q) => s + q.marks, 0),
      awarded: inSec.reduce((s, q) => s + (got.get(q.n) ?? 0), 0),
    };
  });
  return { awarded, total, percent: total ? Math.round((awarded / total) * 100) : 0, bySection };
}
