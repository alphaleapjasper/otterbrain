import { describe, expect, it } from "vitest";
import { advance, checkRetry, current, record, startLesson, tally } from "../lesson-flow";
import type { PublicQuestion } from "@/lib/quiz/schema";

const run = (results: boolean[]) => {
  let flow = startLesson(results.length);
  const phases: string[] = [];
  for (const ok of results) {
    flow = record(flow, ok);
    const next = advance(flow);
    phases.push(next.phase);
    flow = next.flow;
  }
  return { flow, phases };
};

describe("lesson flow", () => {
  it("walks through every question once when all are right", () => {
    const { flow, phases } = run([true, true, true]);
    expect(phases).toEqual(["next", "next", "done"]);
    expect(tally(flow)).toEqual({ total: 3, firstTry: 3, retried: 0 });
  });

  it("queues missed questions for one retry round", () => {
    let { flow, phases } = run([true, false, false]);
    expect(phases.at(-1)).toBe("retry-intro");
    expect(current(flow)).toEqual({ question: 1, retry: true });

    flow = record(flow, true);
    let step = advance(flow);
    expect(step.phase).toBe("next");
    expect(current(step.flow)).toEqual({ question: 2, retry: true });

    flow = record(step.flow, false);
    step = advance(flow);
    expect(step.phase).toBe("done");
    expect(tally(step.flow)).toEqual({ total: 3, firstTry: 1, retried: 1 });
    phases = [];
  });

  it("does not record twice for the same step", () => {
    let flow = startLesson(2);
    flow = record(flow, true);
    flow = record(flow, false);
    expect(tally(flow).firstTry).toBe(1);
  });

  it("refuses to advance before the step is answered", () => {
    const flow = startLesson(2);
    expect(() => advance(flow)).toThrow();
  });
});

describe("checkRetry", () => {
  const mcq: PublicQuestion = { id: "q1", kind: "mcq", prompt: "?", options: ["$\\frac{1}{2}$", "$\\frac{1}{3}$", "1"] };
  const short: PublicQuestion = { id: "q2", kind: "short", prompt: "?", unit: "cm" };

  it("marks a multiple-choice retry against the revealed answer", () => {
    expect(checkRetry(mcq, { kind: "mcq", choice: 1 }, "$\\frac{1}{3}$")).toBe(true);
    expect(checkRetry(mcq, { kind: "mcq", choice: 0 }, "$\\frac{1}{3}$")).toBe(false);
  });

  it("marks a short-answer retry with the same rules as the server", () => {
    expect(checkRetry(short, { kind: "short", text: " 12 cm " }, "12")).toBe(true);
    expect(checkRetry(short, { kind: "short", text: "13" }, "12")).toBe(false);
  });

  it("is false when the response kind doesn't match", () => {
    expect(checkRetry(mcq, { kind: "short", text: "1" }, "1")).toBe(false);
  });
});
