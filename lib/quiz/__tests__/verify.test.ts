import { describe, expect, it } from "vitest";
import { fingerprint } from "../fingerprint";
import type { Question } from "../schema";
import { agreed, verifyPrompt } from "../verify";

const mcq: Question = { kind: "mcq", id: "q1", prompt: "Pick", options: ["a", "b", "c", "d"], answerIndex: 2, explanation: "x" };
const short: Question = { kind: "short", id: "q2", prompt: "How long?", answers: ["3/4"], unit: "m", explanation: "x" };

describe("agreed", () => {
  it("accepts equivalent forms of the same answer", () => {
    const solved = { answers: [{ id: "q1", answer: "(3)", sound: true }, { id: "q2", answer: "0.75", sound: true }] };
    expect(agreed([mcq, short], solved)).toHaveLength(2);
  });
  it("drops mismatches, unsound questions and ones left out", () => {
    expect(agreed([mcq], { answers: [{ id: "q1", answer: "2", sound: true }] })).toEqual([]);
    expect(agreed([short], { answers: [{ id: "q2", answer: "3/4", sound: false }] })).toEqual([]);
    expect(agreed([mcq, short], { answers: [] })).toEqual([]);
  });
});

describe("verifyPrompt", () => {
  it("never shows the answer key to the second solver", () => {
    const p = verifyPrompt("Maths", [{ ...short, answers: ["SECRET"], explanation: "KEY" }]);
    expect(p).not.toContain("SECRET");
    expect(p).not.toContain("KEY");
    expect(p).toContain("Answer in m.");
  });
});

describe("fingerprint", () => {
  it("ignores spacing and case but not the topic", () => {
    expect(fingerprint("maths", "ratio", "What  is 2:4?")).toBe(fingerprint("maths", "ratio", "what is 2:4? "));
    expect(fingerprint("maths", "ratio", "x")).not.toBe(fingerprint("maths", "algebra", "x"));
  });
});
