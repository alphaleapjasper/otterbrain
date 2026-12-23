import { describe, expect, it } from "vitest";
import { mergeStates } from "../merge";
import { INITIAL_STATE, applyReview, type GameState } from "../state";
import { readState } from "../state-schema";

const make = (over: Partial<GameState>): GameState => ({ ...INITIAL_STATE, ...over });

describe("mergeStates", () => {
  const phone = make({
    savedAt: 200, xp: 340, shells: 5, outfit: "cap", owned: ["cap"], dailyGoal: 30, badges: ["first-splash"],
    today: { day: "2026-12-22", xp: 40, tutorBonus: false }, week: { key: "2026-12-21", xp: 90, tier: 0 },
    streak: { count: 4, lastDay: "2026-12-22", freezes: 1 }, path: { "maths:ratio": 2, "maths:algebra": 1 }, onboarded: true,
  });
  const laptop = make({
    savedAt: 100, xp: 310, shells: 45, dailyGoal: 100, badges: ["clean-catch"],
    today: { day: "2026-12-22", xp: 55, tutorBonus: true }, week: { key: "2026-12-14", xp: 400, tier: 0 },
    streak: { count: 9, lastDay: "2026-12-20", freezes: 0 }, path: { "maths:ratio": 4, "made:up": 3 },
  });
  const both = mergeStates(phone, laptop);

  it("never loses progress from either device", () => {
    expect(both.xp).toBe(340);
    expect(both.path).toEqual({ "maths:ratio": 4, "maths:algebra": 1 });
    expect([...both.badges].sort()).toEqual(["clean-catch", "first-splash"]);
    expect(both.today).toEqual({ day: "2026-12-22", xp: 55, tutorBonus: true });
    expect(both.onboarded).toBe(true);
  });
  it("follows the newer copy for choices and spending", () => {
    expect(both).toMatchObject({ dailyGoal: 30, outfit: "cap", shells: 5, savedAt: 200 });
  });
  it("keeps the latest streak and week, not the biggest", () => {
    expect(both.streak).toEqual({ count: 4, lastDay: "2026-12-22", freezes: 1 });
    expect(both.week.key).toBe("2026-12-21");
  });
  it("gives the same answer either way round and when repeated", () => {
    expect(mergeStates(laptop, phone)).toMatchObject({ xp: both.xp, shells: both.shells, streak: both.streak, path: both.path });
    expect(mergeStates(phone, both)).toEqual({ ...both, badges: mergeStates(phone, both).badges });
  });
});

describe("readState", () => {
  it("fills in fields that older saves don't have", () => {
    const old: Record<string, unknown> = { ...INITIAL_STATE, xp: 50 };
    delete old.savedAt;
    delete old.fishCaught;
    expect(readState(old)).toMatchObject({ xp: 50, savedAt: 0, fishCaught: 0 });
  });
  it("rejects impossible values and drops unknown badges", () => {
    expect(readState({ ...INITIAL_STATE, xp: -5 })).toBeNull();
    expect(readState({ ...INITIAL_STATE, dailyGoal: 7 })).toBeNull();
    expect(readState("nope")).toBeNull();
    expect(readState({ ...INITIAL_STATE, badges: ["first-splash", "hacker"] })?.badges).toEqual(["first-splash"]);
  });
});

describe("applyReview", () => {
  it("pays XP per fish caught and unlocks the badge at ten", () => {
    const { state, events } = applyReview(make({ fishCaught: 7 }), { caught: 3, total: 5 }, "2026-12-22");
    expect(events.xp).toBe(45);
    expect(state).toMatchObject({ fishCaught: 10, questionsAnswered: 5, xp: 45 });
    expect(events.newBadges.map((b) => b.id)).toContain("second-catch");
  });
  it("can't catch more fish than there were", () => {
    expect(applyReview(make({}), { caught: 9, total: 4 }, "2026-12-22").state.fishCaught).toBe(4);
  });
});
