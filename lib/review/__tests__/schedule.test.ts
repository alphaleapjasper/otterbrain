import { describe, expect, it } from "vitest";
import { afterAnswer, firstMiss } from "../schedule";

describe("second catch schedule", () => {
  it("brings a missed question back tomorrow", () => {
    expect(firstMiss("2026-12-31")).toEqual({ box: 0, dueOn: "2027-01-01", misses: 1, caught: false });
  });
  it("widens the gap each time it is caught, then lets it go", () => {
    let s = firstMiss("2026-01-01");
    const due: string[] = [];
    for (const day of ["2026-01-02", "2026-01-05", "2026-01-12"]) {
      s = afterAnswer(s, true, day);
      due.push(s.dueOn);
    }
    expect(due).toEqual(["2026-01-05", "2026-01-12", "2026-01-28"]);
    expect(afterAnswer(s, true, "2026-01-28")).toMatchObject({ box: 4, caught: true });
  });
  it("starts over when it gets away again", () => {
    expect(afterAnswer({ box: 2, misses: 1 }, false, "2026-02-10")).toEqual({ box: 0, dueOn: "2026-02-11", misses: 2, caught: false });
  });
});
