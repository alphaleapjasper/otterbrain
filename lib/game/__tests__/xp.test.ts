import { describe, expect, it } from "vitest";
import { XP, lessonReward, levelProgress, xpToReach } from "../xp";

describe("lessonReward", () => {
  it("adds first-try, retry, finish and perfect bonuses", () => {
    const r = lessonReward({ total: 6, firstTry: 6, retried: 0 });
    expect(r.xp).toBe(6 * XP.correct + XP.finish + XP.perfect);
    expect(r.perfect).toBe(true);
    expect(r.breakdown.map((b) => b.label)).toEqual(["Correct answers", "Lesson done", "Perfect lesson"]);
  });

  it("gives smaller XP for answers fixed on the retry round, and no perfect bonus", () => {
    const r = lessonReward({ total: 6, firstTry: 4, retried: 2 });
    expect(r.xp).toBe(4 * XP.correct + 2 * XP.retry + XP.finish);
    expect(r.perfect).toBe(false);
  });

  it("still rewards finishing when nothing was right", () => {
    const r = lessonReward({ total: 6, firstTry: 0, retried: 0 });
    expect(r.xp).toBe(XP.finish);
    expect(r.shells).toBeGreaterThan(0);
  });

  it("gives more shells for a perfect lesson", () => {
    const perfect = lessonReward({ total: 6, firstTry: 6, retried: 0 });
    const ok = lessonReward({ total: 6, firstTry: 3, retried: 3 });
    expect(perfect.shells).toBeGreaterThan(ok.shells);
  });

  it("rejects impossible counts", () => {
    expect(() => lessonReward({ total: 6, firstTry: 5, retried: 2 })).toThrow();
    expect(() => lessonReward({ total: 0, firstTry: 0, retried: 0 })).toThrow();
  });
});

describe("levels", () => {
  it("starts at level 1 with 0 XP", () => {
    expect(xpToReach(1)).toBe(0);
    expect(levelProgress(0)).toEqual({ level: 1, into: 0, needed: 100 });
  });

  it("grows the gap between levels", () => {
    const gaps = [2, 3, 4, 5].map((l) => xpToReach(l + 1) - xpToReach(l));
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });

  it("finds the right level at and around a boundary", () => {
    const at3 = xpToReach(3);
    expect(levelProgress(at3 - 1).level).toBe(2);
    expect(levelProgress(at3).level).toBe(3);
    expect(levelProgress(at3).into).toBe(0);
  });

  it("treats bad input as zero", () => {
    expect(levelProgress(-5).level).toBe(1);
    expect(levelProgress(Number.NaN).level).toBe(1);
  });
});
