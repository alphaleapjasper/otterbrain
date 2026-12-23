import { describe, expect, it } from "vitest";
import { alFor, nextBand } from "../al";

describe("alFor", () => {
  it.each([[100, 1], [90, 1], [89.9, 2], [85, 2], [84, 3], [80, 3], [79, 4], [75, 4], [74, 5], [65, 5], [64, 6], [45, 6], [44, 7], [20, 7], [19, 8], [0, 8]])("%s%% is AL%s", (p, al) => {
    expect(alFor(p)).toBe(al);
  });
  it("treats nonsense as the lowest band", () => {
    expect(alFor(Number.NaN)).toBe(8);
    expect(alFor(140)).toBe(1);
  });
});

describe("nextBand", () => {
  it("counts the marks to the next band", () => {
    expect(nextBand(72, 100)).toEqual({ al: 4, marks: 3 });
    expect(nextBand(33.5, 40)).toEqual({ al: 2, marks: 0.5 });
  });
  it("rounds up to a half mark when the band edge falls between marks", () => {
    // 75% of 50 is 37.5
    expect(nextBand(36, 50)).toEqual({ al: 4, marks: 1.5 });
  });
  it("has nothing above AL1 and ignores empty papers", () => {
    expect(nextBand(95, 100)).toBeNull();
    expect(nextBand(0, 0)).toBeNull();
  });
});
