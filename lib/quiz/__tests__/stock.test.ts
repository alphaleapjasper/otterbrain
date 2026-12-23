import { describe, expect, it } from "vitest";
import { SUBJECTS } from "@/lib/syllabus";
import { TARGET_STOCK, neediest } from "../stock";

describe("neediest", () => {
  it("starts with the warm-up of each river's first unit", () => {
    expect(neediest([], 3).map((s) => `${s.grade}/${s.subject.id}/${s.topic.id}/${s.difficulty}`)).toEqual(["P6/maths/whole-numbers/foundation", "P6/science/diversity/foundation", "P6/english/grammar/foundation"]);
  });
  it("skips topics that are stocked and prefers the emptiest", () => {
    const rows = [
      { grade: "P6", subject: "maths", topic: "whole-numbers", difficulty: "foundation", stock: TARGET_STOCK },
      { grade: "P6", subject: "science", topic: "diversity", difficulty: "foundation", stock: 6 },
    ];
    const picked = neediest(rows, 500).map((s) => `${s.grade}/${s.subject.id}/${s.topic.id}/${s.difficulty}`);
    expect(picked).not.toContain("P6/maths/whole-numbers/foundation");
    expect(picked.at(-1)).toBe("P6/science/diversity/foundation");
    expect(picked).toHaveLength(SUBJECTS.reduce((n, s) => n + s.topics.length, 0) * 3 * 2 - 1);
  });
});
