/**
 * The order of a lesson: every question, with a second go after a hint, then one more round for
 * the ones that were missed twice.
 * Mistakes never end a lesson; they come back so the student can fix them.
 */
import { shortAnswerMatches } from "@/lib/quiz/mark";
import type { PublicQuestion, Response } from "@/lib/quiz/schema";
import type { LessonTally } from "./xp";

export interface Step {
  question: number;
  retry: boolean;
}

export interface LessonFlow {
  readonly steps: readonly Step[];
  readonly at: number;
  /** Result of the first attempt per question (undefined until answered). */
  readonly first: readonly (boolean | undefined)[];
  /** Whether a missed question was fixed on the retry round. */
  readonly fixed: readonly boolean[];
  /** Result recorded for the current step, if any. */
  readonly answered: boolean;
  readonly retryQueued: boolean;
}

export type Phase = "next" | "retry-intro" | "done";

export function startLesson(count: number): LessonFlow {
  return {
    steps: Array.from({ length: count }, (_, question) => ({ question, retry: false })),
    at: 0,
    first: Array.from({ length: count }, () => undefined),
    fixed: Array.from({ length: count }, () => false),
    answered: false,
    retryQueued: false,
  };
}

export function current(flow: LessonFlow): Step {
  return flow.steps[flow.at];
}

export function record(flow: LessonFlow, correct: boolean): LessonFlow {
  if (flow.answered) return flow;
  const step = current(flow);
  if (step.retry) {
    return { ...flow, answered: true, fixed: flow.fixed.map((f, i) => (i === step.question ? correct : f)) };
  }
  return { ...flow, answered: true, first: flow.first.map((f, i) => (i === step.question ? correct : f)) };
}

/** Missed at first, then right after the hint: fixed on the spot, so it needn't come round again. */
export function rescue(flow: LessonFlow): LessonFlow {
  const step = current(flow);
  if (step.retry || flow.first[step.question] !== false) return flow;
  return { ...flow, fixed: flow.fixed.map((f, i) => (i === step.question ? true : f)) };
}

export function advance(flow: LessonFlow): { flow: LessonFlow; phase: Phase } {
  if (!flow.answered) throw new Error("Answer the current question first");
  if (flow.at < flow.steps.length - 1) {
    return { flow: { ...flow, at: flow.at + 1, answered: false }, phase: "next" };
  }
  const missed = flow.first.flatMap((ok, question) => (ok === false && !flow.fixed[question] ? [{ question, retry: true }] : []));
  if (!flow.retryQueued && missed.length > 0) {
    return {
      flow: { ...flow, steps: [...flow.steps, ...missed], at: flow.at + 1, answered: false, retryQueued: true },
      phase: "retry-intro",
    };
  }
  return { flow, phase: "done" };
}

export function tally(flow: LessonFlow): LessonTally {
  return {
    total: flow.first.length,
    firstTry: flow.first.filter((ok) => ok === true).length,
    retried: flow.fixed.filter(Boolean).length,
  };
}

/** Mark a retry in the browser: the right answer is already shown after the first try. */
export function checkRetry(question: PublicQuestion, response: Response, correctAnswer: string): boolean {
  if (question.kind === "mcq" && response.kind === "mcq") {
    return question.options[response.choice] === correctAnswer;
  }
  if (question.kind === "short" && response.kind === "short") {
    return shortAnswerMatches(response.text, [correctAnswer], question.unit);
  }
  return false;
}
