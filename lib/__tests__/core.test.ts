import { describe, expect, it } from "vitest";
import { mark, normalise, shortAnswerMatches, starsFor } from "../quiz/mark";
import { questionSchema, quizSchema, toPublicQuestion, type Question } from "../quiz/schema";
import { splitSettled } from "../stream-math";
import { SUBJECTS, findTopic } from "../syllabus";
import { staggerDelay, MAX_STAGGERED, STAGGER_S } from "../motion";

const mcq: Question = {
  kind: "mcq",
  id: "q1",
  prompt: "What is $\\frac{1}{2} + \\frac{1}{4}$?",
  options: ["$\\frac{3}{4}$", "$\\frac{2}{6}$", "$\\frac{1}{8}$", "1"],
  answerIndex: 0,
  explanation: "Make the denominators the same.",
};
const short: Question = {
  kind: "short",
  id: "q2",
  prompt: "A tank holds 1,200 ml. How many litres?",
  answers: ["1.2"],
  unit: "l",
  explanation: "1000 ml = 1 l",
};

describe("quiz schema", () => {
  it("accepts a valid quiz", () => {
    expect(quizSchema.parse({ subject: "maths", topic: "fractions", questions: [mcq, short] }).questions).toHaveLength(2);
  });
  it("rejects an mcq answer index past the options", () => {
    expect(questionSchema.safeParse({ ...mcq, answerIndex: 9 }).success).toBe(false);
  });
  it("rejects fewer than 3 options", () => {
    expect(questionSchema.safeParse({ ...mcq, options: ["a", "b"] }).success).toBe(false);
  });
  it("strips answers and explanations for the client", () => {
    const pub = toPublicQuestion(mcq);
    expect(pub).not.toHaveProperty("answerIndex");
    expect(pub).not.toHaveProperty("explanation");
    const pubShort = toPublicQuestion(short);
    expect(pubShort).not.toHaveProperty("answers");
  });
});

describe("marking", () => {
  it("marks mcq choices", () => {
    expect(mark(mcq, { kind: "mcq", choice: 0 }).correct).toBe(true);
    expect(mark(mcq, { kind: "mcq", choice: 2 }).correct).toBe(false);
    expect(mark(mcq, { kind: "short", text: "3/4" }).correct).toBe(false);
  });
  it("accepts equivalent short answers", () => {
    expect(mark(short, { kind: "short", text: " 1.2 L " }).correct).toBe(true);
    expect(mark(short, { kind: "short", text: "1.20" }).correct).toBe(true);
    expect(mark(short, { kind: "short", text: "12" }).correct).toBe(false);
    expect(mark(short, { kind: "short", text: "" }).correct).toBe(false);
  });
  it("matches fractions, mixed numbers and thousands separators", () => {
    expect(shortAnswerMatches("3/4", ["0.75"])).toBe(true);
    expect(shortAnswerMatches("1 1/2", ["1.5"])).toBe(true);
    expect(shortAnswerMatches("1,200", ["1200"])).toBe(true);
    expect(shortAnswerMatches("1/0", ["0"])).toBe(false);
    expect(shortAnswerMatches("Evaporation.", ["evaporation"])).toBe(true);
  });
  it("normalises whitespace and case", () => {
    expect(normalise("  Hello   World ")).toBe("hello world");
  });
  it("includes the unit in the model answer", () => {
    expect(mark(short, { kind: "short", text: "x" }).correctAnswer).toBe("1.2 l");
  });
  it("awards stars by ratio", () => {
    expect(starsFor(10, 10)).toBe(3);
    expect(starsFor(7, 10)).toBe(2);
    expect(starsFor(4, 10)).toBe(1);
    expect(starsFor(1, 10)).toBe(0);
    expect(starsFor(0, 0)).toBe(0);
  });
});

describe("splitSettled", () => {
  it("passes plain text through", () => {
    expect(splitSettled("Hello there")).toEqual({ settled: "Hello there", pending: "" });
  });
  it("holds back an unclosed inline span", () => {
    expect(splitSettled("So $\\frac{3}{")).toEqual({ settled: "So ", pending: "$\\frac{3}{" });
  });
  it("releases a closed inline span", () => {
    expect(splitSettled("So $x$ is 4").pending).toBe("");
  });
  it("holds back an unclosed block", () => {
    const r = splitSettled("Step 1\n$$x = 3 +");
    expect(r.settled).toBe("Step 1\n");
  });
  it("releases a closed block", () => {
    expect(splitSettled("$$x=3$$ done").pending).toBe("");
  });
  it("treats an escaped dollar as text", () => {
    expect(splitSettled("It costs \\$5")).toEqual({ settled: "It costs \\$5", pending: "" });
  });
  it("handles several spans", () => {
    expect(splitSettled("$a$ and $b$ and $c").settled).toBe("$a$ and $b$ and ");
  });
});

describe("syllabus and motion", () => {
  it("has unique topic ids per subject", () => {
    for (const s of SUBJECTS) {
      const ids = s.topics.map((t) => t.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(findTopic("maths", "ratio")?.name).toBe("Ratio");
    expect(findTopic("maths", "nope")).toBeUndefined();
  });
  it("caps stagger delay", () => {
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(50)).toBeCloseTo((MAX_STAGGERED - 1) * STAGGER_S);
  });
});
