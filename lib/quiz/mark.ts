import { isMoney, withUnit } from "@/lib/math-text";
import type { Question, Response } from "./schema";

export interface Marked {
  correct: boolean;
  correctAnswer: string;
  explanation: string;
}

/**
 * What the browser hears after an answer. A first miss says only that it missed, so the
 * student can use the hint and try again; the answer and working come after that.
 */
export type Reply = Marked | { correct: false; again: true };

export const needsAnotherGo = (r: Reply): r is { correct: false; again: true } => "again" in r;

/** Lowercase, trim, drop thousands separators, units and trailing full stops. */
export function normalise(raw: string, unit?: string): string {
  let s = raw.trim().toLowerCase().replace(/\s+/g, " ");
  // "$25", "S$25" and "25 $" are all the same amount.
  if (isMoney(unit)) s = s.replace(/^s?\$\s*/, "").replace(/\s*s?\$$/, "");
  else if (unit) {
    const u = unit.trim().toLowerCase();
    if (u && s.endsWith(u)) s = s.slice(0, -u.length).trim();
  }
  s = s.replace(/[.。]+$/, "");
  if (/^-?[\d,]+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  return s;
}

function parseNumber(s: string): number | null {
  const frac = s.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (frac) {
    const d = Number(frac[2]);
    return d === 0 ? null : Number(frac[1]) / d;
  }
  const mixed = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const d = Number(mixed[3]);
    return d === 0 ? null : Number(mixed[1]) + Number(mixed[2]) / d;
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return null;
}

export function shortAnswerMatches(given: string, accepted: readonly string[], unit?: string): boolean {
  const g = normalise(given, unit);
  if (!g) return false;
  return accepted.some((a) => {
    const n = normalise(a, unit);
    if (n === g) return true;
    const gn = parseNumber(g);
    const an = parseNumber(n);
    return gn !== null && an !== null && Math.abs(gn - an) < 1e-9;
  });
}

export function mark(question: Question, response: Response): Marked {
  if (question.kind === "mcq") {
    const correct = response.kind === "mcq" && response.choice === question.answerIndex;
    return {
      correct,
      correctAnswer: question.options[question.answerIndex],
      explanation: question.explanation,
    };
  }
  const correct = response.kind === "short" && shortAnswerMatches(response.text, question.answers, question.unit);
  const model = question.answers[0];
  return {
    correct,
    correctAnswer: withUnit(model, question.unit),
    explanation: question.explanation,
  };
}

/** 3 stars at 90%+, 2 at 70%+, 1 at 40%+. */
export function starsFor(correct: number, total: number): 0 | 1 | 2 | 3 {
  if (total <= 0) return 0;
  const r = correct / total;
  if (r >= 0.9) return 3;
  if (r >= 0.7) return 2;
  if (r >= 0.4) return 1;
  return 0;
}
