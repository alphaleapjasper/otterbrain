import { describe, expect, it } from "vitest";
import { INITIAL_STATE, applyLesson, applyTutorMessage, buy, parseState, rollover, wear, type GameState } from "../state";
import { LESSONS_PER_UNIT, unitsFor } from "../path";
import { GROUP_SIZE, rankEntries, sampleRivals, zoneFor } from "../league";
import { isValidNickname, nicknameFor } from "../nickname";
import { XP } from "../xp";

const perfect = { total: 6, firstTry: 6, retried: 0 };
const unit = unitsFor("maths")[0].id;
const start: GameState = { ...INITIAL_STATE, onboarded: true, dailyGoal: 50 };

describe("applyLesson", () => {
  it("adds XP, shells and counts", () => {
    const { state, events } = applyLesson(start, { tally: perfect, unitId: unit, node: 0 }, "2026-12-19");
    expect(state.xp).toBe(events.reward.xp);
    expect(state.shells).toBe(events.reward.shells);
    expect(state.lessonsDone).toBe(1);
    expect(state.questionsAnswered).toBe(6);
    expect(state.path[unit]).toBe(1);
  });

  it("meets the daily goal once and starts the streak", () => {
    const first = applyLesson(start, { tally: perfect }, "2026-12-19");
    expect(first.events.goalReachedNow).toBe(true);
    expect(first.events.streakExtended).toBe(true);
    expect(first.state.streak.count).toBe(1);
    const second = applyLesson(first.state, { tally: perfect }, "2026-12-19");
    expect(second.events.goalReachedNow).toBe(false);
    expect(second.state.streak.count).toBe(1);
  });

  it("awards the first badges", () => {
    const { events } = applyLesson(start, { tally: perfect }, "2026-12-19");
    const ids = events.newBadges.map((b) => b.id);
    expect(ids).toContain("first-splash");
    expect(ids).toContain("clean-catch");
  });

  it("detects a level up", () => {
    const near = { ...start, xp: 95 };
    const { events } = applyLesson(near, { tally: perfect }, "2026-12-19");
    expect(events.levelBefore).toBe(1);
    expect(events.levelAfter).toBe(2);
  });

  it("resets today's XP on a new day but keeps the week", () => {
    const day1 = applyLesson(start, { tally: perfect }, "2026-12-21").state;
    const day2 = applyLesson(day1, { tally: perfect }, "2026-12-22").state;
    expect(day2.today.xp).toBe(day1.today.xp);
    expect(day2.week.xp).toBe(day1.week.xp * 2);
    expect(day2.streak.count).toBe(2);
  });

  it("only advances the path on a passed jump test", () => {
    const later = unitsFor("maths")[2].id;
    const failed = applyLesson(start, { tally: { total: 10, firstTry: 5, retried: 5 }, unitId: later, node: LESSONS_PER_UNIT, jump: true }, "2026-12-19");
    expect(failed.state.path[later]).toBeUndefined();
    const passed = applyLesson(start, { tally: { total: 10, firstTry: 9, retried: 1 }, unitId: later, node: LESSONS_PER_UNIT, jump: true }, "2026-12-19");
    expect(passed.events.unitCompleted).toBe(later);
    expect(passed.state.path[unitsFor("maths")[0].id]).toBe(LESSONS_PER_UNIT + 1);
  });

  it("marks a comeback after three days away", () => {
    const old = { ...start, lastActiveDay: "2026-12-10" };
    const { events } = applyLesson(old, { tally: perfect }, "2026-12-19");
    expect(events.newBadges.map((b) => b.id)).toContain("welcome-back");
  });
});

describe("tutor bonus", () => {
  it("gives XP once a day and counts photos", () => {
    let s = applyTutorMessage(start, { photo: true }, "2026-12-19");
    s = applyTutorMessage(s, { photo: false }, "2026-12-19");
    expect(s.xp).toBe(XP.tutorDaily);
    expect(s.photoQuestions).toBe(1);
    expect(s.badges).toContain("snap-solver");
  });
});

describe("closet", () => {
  it("buys and wears an item", () => {
    const r = buy({ ...start, shells: 100 }, "cap");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.shells).toBe(60);
      expect(r.state.outfit).toBe("cap");
      expect(wear(r.state, "none").outfit).toBe("none");
    }
  });

  it("refuses when short of shells, already owned or unknown", () => {
    expect(buy({ ...start, shells: 5 }, "cap")).toEqual({ ok: false, reason: "shells" });
    expect(buy({ ...start, shells: 500, owned: ["cap"] }, "cap")).toEqual({ ok: false, reason: "owned" });
    expect(buy({ ...start, shells: 500 }, "jetpack")).toEqual({ ok: false, reason: "unknown" });
  });

  it("can't wear what you don't own", () => {
    expect(wear(start, "crown").outfit).toBe("none");
  });

  it("caps streak freezes", () => {
    expect(buy({ ...start, shells: 500, streak: { count: 3, lastDay: null, freezes: 2 } }, "freeze")).toEqual({ ok: false, reason: "full" });
  });
});

describe("storage", () => {
  it("falls back to defaults for missing or broken data", () => {
    expect(parseState(null)).toBe(INITIAL_STATE);
    expect(parseState("{not json")).toBe(INITIAL_STATE);
    expect(parseState(JSON.stringify({ version: 9 }))).toBe(INITIAL_STATE);
    expect(parseState(JSON.stringify({ version: 1, xp: 42 })).xp).toBe(42);
  });

  it("rolls the day and week over", () => {
    const s = rollover({ ...start, today: { day: "2026-12-18", xp: 40, tutorBonus: true }, week: { key: "2026-12-14", xp: 300, tier: 2 } }, "2026-12-21");
    expect(s.today).toEqual({ day: "2026-12-21", xp: 0, tutorBonus: false });
    expect(s.week).toEqual({ key: "2026-12-21", xp: 0, tier: 2 });
  });
});

describe("league", () => {
  it("promotes the top and relegates the bottom, except at the ends", () => {
    expect(zoneFor(1, 20, 0)).toBe("up");
    expect(zoneFor(20, 20, 0)).toBe("stay");
    expect(zoneFor(20, 20, 2)).toBe("down");
    expect(zoneFor(1, 20, 5)).toBe("stay");
  });

  it("ranks by XP", () => {
    const ranked = rankEntries(
      [
        { id: "a", nickname: "A", xp: 10, outfit: "none" },
        { id: "b", nickname: "B", xp: 30, outfit: "none" },
      ],
      1,
    );
    expect(ranked.map((r) => r.id)).toEqual(["b", "a"]);
  });

  it("makes stable sample rivals that are clearly marked", () => {
    const a = sampleRivals("2026-12-21", 0, 0.5);
    expect(a).toHaveLength(GROUP_SIZE - 1);
    expect(a).toEqual(sampleRivals("2026-12-21", 0, 0.5));
    expect(a.every((r) => r.sample && isValidNickname(r.nickname))).toBe(true);
  });
});

describe("nicknames", () => {
  it("only uses the fixed word lists", () => {
    for (const seed of [0, 1, 999, 123456, 2 ** 31]) expect(isValidNickname(nicknameFor(seed))).toBe(true);
    expect(isValidNickname("Jane Tan 123")).toBe(false);
  });
});
