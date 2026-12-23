import { describe, expect, it } from "vitest";
import { rankTopics } from "../progress";
import { masteryOf, suggestions, weekHeadline, weekSummary } from "../report";

const TODAY = "2026-12-22";

describe("weekSummary", () => {
  const rows = [
    { day: "2026-12-22", answered: 10, correct: 7 },
    { day: "2026-12-16", answered: 6, correct: 5 },
    { day: "2026-12-15", answered: 20, correct: 9 },
  ];
  it("covers seven days ending today and compares with the week before", () => {
    const w = weekSummary(rows, TODAY);
    expect(w.days).toHaveLength(7);
    expect(w.days[0].day).toBe("2026-12-16");
    expect(w).toMatchObject({ activeDays: 2, answered: 16, correct: 12, accuracy: 0.75, change: -4 });
  });
  it("counts a marked paper as practice", () => {
    const w = weekSummary([], TODAY, ["2026-12-20", "2026-12-01"]);
    expect(w).toMatchObject({ papers: 1, activeDays: 1, answered: 0 });
    expect(weekHeadline(w)).toBe("1 paper over 1 day");
    expect(weekHeadline(weekSummary(rows, TODAY, ["2026-12-22"]))).toBe("16 questions and 1 paper over 2 days");
    expect(weekHeadline(weekSummary([], TODAY))).toBe("No practice this week");
  });
  it("has no accuracy for an empty week", () => {
    expect(weekSummary([], TODAY)).toMatchObject({ answered: 0, accuracy: null, change: 0 });
  });
});

describe("masteryOf", () => {
  it("needs enough answers before judging", () => {
    expect(masteryOf(undefined)).toBe("new");
    expect(masteryOf({ answered: 4, accuracy: 1 })).toBe("new");
  });
  it.each([[0.9, "strong"], [0.85, "strong"], [0.75, "growing"], [0.5, "shaky"]] as const)("%s reads as %s", (accuracy, level) => {
    expect(masteryOf({ answered: 10, accuracy })).toBe(level);
  });
});

describe("suggestions", () => {
  const topics = rankTopics([{ subject: "maths", topic: "ratio", answered: 10, correct: 4, lastPractised: "2026-12-20" }]);
  it("puts missed questions first, then the weakest topic", () => {
    const s = suggestions({ topics, due: 3, papers: 2, activeDays: 5 });
    expect(s.map((x) => x.href)).toEqual(["/review", "/practice/run?subject=maths&topic=ratio&difficulty=foundation"]);
    expect(s[1].why).toContain("4 of 10");
  });
  it("never gives more than three, and always gives one", () => {
    expect(suggestions({ topics, due: 1, papers: 0, activeDays: 0 })).toHaveLength(3);
    expect(suggestions({ topics: [], due: 0, papers: 4, activeDays: 6 })).toHaveLength(1);
  });
});
