import { describe, expect, it } from "vitest";
import { canBand } from "@/lib/al";
import { quizPrompt } from "@/lib/ai/prompts";
import { SUBJECTS } from "@/lib/syllabus";
import { advance, record, rescue, startLesson, tally } from "../lesson-flow";
import { LESSONS_PER_UNIT, passMark } from "../path";
import { INITIAL_STATE, applyLesson, applyPaper } from "../state";
import { paperXp } from "../xp";

const DAY = "2026-12-22";
const unitId = "maths:whole-numbers";

describe("a second go after a hint", () => {
  it("doesn't come round again once it is fixed on the spot", () => {
    let f = rescue(record(startLesson(2), false));
    expect(tally(f)).toEqual({ total: 2, firstTry: 0, retried: 1 });
    f = record(advance(f).flow, true);
    expect(advance(f).phase).toBe("done");
  });
  it("comes round once more when missed twice", () => {
    const f = record(advance(record(startLesson(2), false)).flow, true);
    expect(advance(f).phase).toBe("retry-intro");
  });
  it("can't rescue a question that was right, or one in the retry round", () => {
    const right = record(startLesson(1), true);
    expect(rescue(right)).toBe(right);
  });
});

describe("checkpoints and jumps have to be passed", () => {
  const play = (firstTry: number, jump: boolean) => applyLesson(INITIAL_STATE, { tally: { total: 10, firstTry, retried: 0 }, unitId, node: LESSONS_PER_UNIT, jump }, DAY);
  it("needs 6 of 10 for a checkpoint and 8 of 10 to jump", () => {
    expect([passMark(10, false), passMark(10, true)]).toEqual([6, 8]);
    expect(play(5, false)).toMatchObject({ state: { path: {} }, events: { test: { passed: false, needed: 6 }, unitCompleted: null } });
    expect(play(6, false).events).toMatchObject({ test: { passed: true }, unitCompleted: unitId });
    expect(play(7, true)).toMatchObject({ state: { path: {} }, events: { test: { passed: false, needed: 8, jump: true } } });
    expect(play(8, true).events.unitCompleted).toBe(unitId);
  });
  it("still pays XP for a checkpoint that wasn't passed", () => {
    expect(play(5, false).events.reward.xp).toBeGreaterThan(50);
  });
  it("never blocks an ordinary lesson", () => {
    const { state, events } = applyLesson(INITIAL_STATE, { tally: { total: 6, firstTry: 0, retried: 0 }, unitId, node: 0 }, DAY);
    expect(state.path[unitId]).toBe(1);
    expect(events.test).toBeNull();
  });
});

describe("papers", () => {
  it("pays the finishing bonus for the share that was tried", () => {
    expect(paperXp(20, 1)).toBe(50);
    expect(paperXp(1, 1 / 23)).toBe(2);
    expect(applyPaper(INITIAL_STATE, { marksAwarded: 0, percent: 0, questions: 23, attempted: 0 }, DAY).events.xp).toBe(0);
  });
  it("only shows a band once half the paper has been tried", () => {
    expect(canBand(11, 23)).toBe(false);
    expect(canBand(12, 23)).toBe(true);
    expect(canBand(0, 0)).toBe(false);
  });
});

describe("question level", () => {
  it("asks for the student's own year", () => {
    const [s] = SUBJECTS;
    expect(quizPrompt(s, s.topics[0], "standard", 6, "P5")).toContain("by the end of Primary 5");
    expect(quizPrompt(s, s.topics[0], "standard", 6)).toContain("preparing for the PSLE");
  });
});
