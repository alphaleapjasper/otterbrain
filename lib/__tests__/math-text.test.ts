import katex from "katex";
import { describe, expect, it } from "vitest";
import { isMoney, tidyMoney, withUnit } from "../math-text";
import { mark, shortAnswerMatches } from "../quiz/mark";
import { splitSettled } from "../stream-math";

describe("tidyMoney", () => {
  it.each([
    ["Siti had $\\$50$. She bought a book for $\\$17$.", "Siti had \\$50. She bought a book for \\$17."],
    ["A pen costs $5 and a book costs $7.", "A pen costs \\$5 and a book costs \\$7."],
    ["He paid $12.50.", "He paid \\$12.50."],
    ["Each costs \\$3, so 4 cost \\$12.", "Each costs \\$3, so 4 cost \\$12."],
    ["$25", "\\$25"],
  ])("shows money as money: %s", (input, output) => {
    expect(tidyMoney(input)).toBe(output);
  });

  it.each(["One unit is $64 \\div 8 = 8$.", "What is $\\frac{2}{3}$ of $48$?", "$3$ shirts", "$$x = 5$$", "$2 : 3$", "$45$ and $60$ marks", "$12$ cm"])("leaves maths alone: %s", (text) => {
    expect(tidyMoney(text)).toBe(text);
  });

  it("keeps a sum of money as maths with a proper dollar sign", () => {
    const tidy = tidyMoney("$\\$50 - \\$25$");
    expect(tidy).toBe("$\\text{\\textdollar}50 - \\text{\\textdollar}25$");
    // The renderer has to know the command, or students see red source code.
    expect(() => katex.renderToString(tidy.slice(1, -1), { throwOnError: true })).not.toThrow();
  });
});

describe("money answers", () => {
  it("puts the sign in front", () => {
    expect(isMoney("$")).toBe(true);
    expect(isMoney("cm")).toBe(false);
    expect(withUnit("25", "$")).toBe("$25");
    expect(withUnit("12", "cm")).toBe("12 cm");
    expect(withUnit("3/4", undefined)).toBe("3/4");
  });

  it.each(["25", "$25", "25.00", "$25.00", "25 $", "S$25"])("accepts %s", (given) => {
    expect(shortAnswerMatches(given, ["25"], "$")).toBe(true);
  });

  it("marks a retry against the answer as it was shown", () => {
    const { correctAnswer } = mark({ kind: "short", id: "q", prompt: "?", answers: ["1250"], unit: "$", explanation: "." }, { kind: "short", text: "1,250" });
    expect(correctAnswer).toBe("$1250");
    expect(shortAnswerMatches("1250", [correctAnswer], "$")).toBe(true);
  });
});

describe("splitSettled", () => {
  it("doesn't end maths at an escaped dollar while a reply streams in", () => {
    expect(splitSettled("Pay $\\$50 - \\$1")).toEqual({ settled: "Pay ", pending: "$\\$50 - \\$1" });
  });
});
