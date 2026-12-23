/**
 * The whole game state for one student and the pure functions that change it.
 * Used by the on-device store in demo mode; the server applies the same rules.
 */
import { BADGES, earnedBadgeIds, type Badge, type BadgeStats } from "./badges";
import { CLOSET, findItem, isAccessory, type OtterAccessory } from "./closet";
import { MAX_FREEZES, daysBetween, displayStreak, meetGoal, weekKey, type StreakState } from "./streak";
import { LESSONS_PER_UNIT, NODES_PER_UNIT, completeNode, findUnit, passMark, type PathProgress } from "./path";
import { XP, lessonReward, levelProgress, paperXp, type LessonReward, type LessonTally } from "./xp";
import type { Grade, SubjectId } from "@/lib/syllabus";

export const DAILY_GOALS = [
  { xp: 50, name: "Chill", blurb: "One lesson a day" },
  { xp: 100, name: "Steady", blurb: "Two lessons a day" },
  { xp: 200, name: "Champion", blurb: "Three lessons a day" },
] as const;
/** 30 was offered in an early version, so saved progress may still have it. */
export type DailyGoal = (typeof DAILY_GOALS)[number]["xp"] | 30;
export type { Grade };

export interface GameState {
  version: 1;
  /** When this copy last changed (ms), so two devices can be joined. */
  savedAt: number;
  onboarded: boolean;
  grade: Grade;
  subject: SubjectId;
  dailyGoal: DailyGoal;
  nickname: string;
  leaderboard: boolean;
  xp: number;
  shells: number;
  today: { day: string | null; xp: number; tutorBonus: boolean };
  week: { key: string | null; xp: number; tier: number };
  streak: StreakState;
  bestStreak: number;
  lastActiveDay: string | null;
  lessonsDone: number;
  perfectLessons: number;
  questionsAnswered: number;
  photoQuestions: number;
  championDay: boolean;
  comeback: boolean;
  papersDone: number;
  bestPaperPercent: number;
  /** Missed questions that were later answered right in a review. */
  fishCaught: number;
  path: PathProgress;
  badges: readonly string[];
  owned: readonly OtterAccessory[];
  outfit: OtterAccessory;
}

export const INITIAL_STATE: GameState = {
  version: 1,
  savedAt: 0,
  onboarded: false,
  grade: "P6",
  subject: "maths",
  dailyGoal: 50,
  nickname: "",
  leaderboard: true,
  xp: 0,
  shells: 0,
  today: { day: null, xp: 0, tutorBonus: false },
  week: { key: null, xp: 0, tier: 0 },
  streak: { count: 0, lastDay: null, freezes: 0 },
  bestStreak: 0,
  lastActiveDay: null,
  lessonsDone: 0,
  perfectLessons: 0,
  questionsAnswered: 0,
  photoQuestions: 0,
  championDay: false,
  comeback: false,
  papersDone: 0,
  bestPaperPercent: 0,
  fishCaught: 0,
  path: {},
  badges: [],
  owned: [],
  outfit: "none",
};

export interface LessonEvents {
  reward: LessonReward;
  xpToday: number;
  goal: number;
  goalReachedNow: boolean;
  streak: number;
  streakExtended: boolean;
  streakBroken: boolean;
  earnedFreeze: boolean;
  levelBefore: number;
  levelAfter: number;
  newBadges: readonly Badge[];
  unitCompleted: string | null;
  /** For checkpoints and jumps: whether it was passed, and how many were needed. */
  test: { passed: boolean; needed: number; jump: boolean } | null;
}

/** Bring day/week counters up to date before changing anything. */
export function rollover(state: GameState, today: string): GameState {
  let next = state;
  if (state.today.day !== today) next = { ...next, today: { day: today, xp: 0, tutorBonus: false } };
  const wk = weekKey(today);
  if (state.week.key !== wk) next = { ...next, week: { key: wk, xp: 0, tier: state.week.tier } };
  return next;
}

function unitsDone(path: PathProgress): Partial<Record<SubjectId, number>> {
  const out: Partial<Record<SubjectId, number>> = {};
  for (const [id, done] of Object.entries(path)) {
    if (done < NODES_PER_UNIT) continue;
    const subject = id.split(":")[0] as SubjectId;
    out[subject] = (out[subject] ?? 0) + 1;
  }
  return out;
}

export function badgeStats(s: GameState): BadgeStats {
  return {
    lessonsDone: s.lessonsDone,
    perfectLessons: s.perfectLessons,
    bestStreak: s.bestStreak,
    questionsAnswered: s.questionsAnswered,
    photoQuestions: s.photoQuestions,
    unitsDone: unitsDone(s.path),
    level: levelProgress(s.xp).level,
    comeback: s.comeback,
    championDay: s.championDay,
    papersDone: s.papersDone,
    bestPaperPercent: s.bestPaperPercent,
    fishCaught: s.fishCaught,
  };
}

function withBadges(s: GameState): { state: GameState; newBadges: Badge[] } {
  const earned = earnedBadgeIds(badgeStats(s));
  const fresh = earned.filter((id) => !s.badges.includes(id));
  if (fresh.length === 0) return { state: s, newBadges: [] };
  return {
    state: { ...s, badges: [...s.badges, ...fresh] },
    newBadges: fresh.map((id) => BADGES.find((b) => b.id === id)).filter((b): b is Badge => Boolean(b)),
  };
}

/** Add XP to the totals and update the streak when the daily goal is first met. */
function addXp(s: GameState, amount: number, today: string) {
  const before = s.today.xp;
  const xpToday = before + amount;
  const goalReachedNow = before < s.dailyGoal && xpToday >= s.dailyGoal;
  let next: GameState = {
    ...s,
    xp: s.xp + amount,
    today: { ...s.today, xp: xpToday },
    week: { ...s.week, xp: s.week.xp + amount },
  };
  let change = null;
  if (goalReachedNow) {
    change = meetGoal(next.streak, today);
    next = {
      ...next,
      streak: change.state,
      bestStreak: Math.max(next.bestStreak, change.state.count),
      championDay: next.championDay || next.dailyGoal >= 100,
    };
  }
  return { state: next, goalReachedNow, change };
}

export interface LessonInput {
  tally: LessonTally;
  unitId?: string;
  node?: number;
  jump?: boolean;
}

export function applyLesson(prev: GameState, input: LessonInput, today: string): { state: GameState; events: LessonEvents } {
  const reward = lessonReward(input.tally);
  let s = rollover(prev, today);
  const levelBefore = levelProgress(s.xp).level;
  const away = s.lastActiveDay ? daysBetween(s.lastActiveDay, today) : 0;

  s = {
    ...s,
    shells: s.shells + reward.shells,
    lessonsDone: s.lessonsDone + 1,
    perfectLessons: s.perfectLessons + (reward.perfect ? 1 : 0),
    questionsAnswered: s.questionsAnswered + input.tally.total,
    comeback: s.comeback || away >= 3,
    lastActiveDay: today,
  };

  let unitCompleted: string | null = null;
  let test: LessonEvents["test"] = null;
  if (input.unitId && input.node !== undefined && findUnit(input.unitId)) {
    const before = s.path[input.unitId] ?? 0;
    const jump = input.jump ?? false;
    if (jump || input.node >= LESSONS_PER_UNIT) {
      const needed = passMark(input.tally.total, jump);
      test = { passed: input.tally.firstTry >= needed, needed, jump };
    }
    // Lessons always move Kaki along. Checkpoints and jumps have to be passed.
    if (!test || test.passed) {
      s = { ...s, path: completeNode(s.path, input.unitId, input.node, { jump }) };
      if (before < NODES_PER_UNIT && (s.path[input.unitId] ?? 0) >= NODES_PER_UNIT) unitCompleted = input.unitId;
    }
  }

  const added = addXp(s, reward.xp, today);
  s = added.state;
  const badged = withBadges(s);
  s = badged.state;

  return {
    state: s,
    events: {
      reward,
      xpToday: s.today.xp,
      goal: s.dailyGoal,
      goalReachedNow: added.goalReachedNow,
      streak: s.streak.count,
      streakExtended: added.change?.extended ?? false,
      streakBroken: added.change?.broken ?? false,
      earnedFreeze: added.change?.earnedFreeze ?? false,
      levelBefore,
      levelAfter: levelProgress(s.xp).level,
      newBadges: badged.newBadges,
      unitCompleted,
      test,
    },
  };
}

export interface ReviewEvents {
  xp: number;
  goalReachedNow: boolean;
  streak: number;
  streakExtended: boolean;
  streakBroken: boolean;
  earnedFreeze: boolean;
  levelBefore: number;
  levelAfter: number;
  newBadges: readonly Badge[];
}

/** A finished review: XP for each fish caught, plus the finishing bonus. */
export function applyReview(prev: GameState, input: { caught: number; total: number }, today: string): { state: GameState; events: ReviewEvents } {
  const caught = Math.min(Math.max(0, input.caught), input.total);
  const xp = caught * XP.correct + XP.finish;
  let s = rollover(prev, today);
  const levelBefore = levelProgress(s.xp).level;
  s = { ...s, fishCaught: s.fishCaught + caught, questionsAnswered: s.questionsAnswered + input.total, lastActiveDay: today };
  const added = addXp(s, xp, today);
  const badged = withBadges(added.state);
  return {
    state: badged.state,
    events: {
      xp,
      goalReachedNow: added.goalReachedNow,
      streak: badged.state.streak.count,
      streakExtended: added.change?.extended ?? false,
      streakBroken: added.change?.broken ?? false,
      earnedFreeze: added.change?.earnedFreeze ?? false,
      levelBefore,
      levelAfter: levelProgress(badged.state.xp).level,
      newBadges: badged.newBadges,
    },
  };
}

export interface PaperEvents {
  xp: number;
  xpToday: number;
  goal: number;
  goalReachedNow: boolean;
  streak: number;
  streakExtended: boolean;
  streakBroken: boolean;
  earnedFreeze: boolean;
  levelBefore: number;
  levelAfter: number;
  newBadges: Badge[];
}

/** A handed-in, marked paper: XP for finishing plus one per mark, and paper badges. */
export function applyPaper(prev: GameState, input: { marksAwarded: number; percent: number; questions: number; attempted: number }, today: string): { state: GameState; events: PaperEvents } {
  const xp = paperXp(input.marksAwarded, input.questions ? input.attempted / input.questions : 0);
  let s = rollover(prev, today);
  const levelBefore = levelProgress(s.xp).level;
  const away = s.lastActiveDay ? daysBetween(s.lastActiveDay, today) : 0;
  s = {
    ...s,
    papersDone: s.papersDone + 1,
    bestPaperPercent: Math.max(s.bestPaperPercent, input.percent),
    questionsAnswered: s.questionsAnswered + input.attempted,
    comeback: s.comeback || away >= 3,
    lastActiveDay: today,
  };
  const added = addXp(s, xp, today);
  const badged = withBadges(added.state);
  s = badged.state;
  return {
    state: s,
    events: {
      xp,
      xpToday: s.today.xp,
      goal: s.dailyGoal,
      goalReachedNow: added.goalReachedNow,
      streak: s.streak.count,
      streakExtended: added.change?.extended ?? false,
      streakBroken: added.change?.broken ?? false,
      earnedFreeze: added.change?.earnedFreeze ?? false,
      levelBefore,
      levelAfter: levelProgress(s.xp).level,
      newBadges: badged.newBadges,
    },
  };
}

/** First tutor chat of the day earns a small bonus; photos count towards a badge. */
export function applyTutorMessage(prev: GameState, opts: { photo: boolean }, today: string): GameState {
  let s = rollover(prev, today);
  if (opts.photo) s = { ...s, photoQuestions: s.photoQuestions + 1 };
  if (!s.today.tutorBonus) {
    s = addXp({ ...s, today: { ...s.today, tutorBonus: true } }, XP.tutorDaily, today).state;
  }
  return withBadges({ ...s, lastActiveDay: today }).state;
}

export type BuyResult = { ok: true; state: GameState } | { ok: false; reason: "unknown" | "owned" | "shells" | "full" };

export function buy(s: GameState, itemId: string): BuyResult {
  const item = findItem(itemId);
  if (!item) return { ok: false, reason: "unknown" };
  if (s.shells < item.price) return { ok: false, reason: "shells" };
  if (item.id === "freeze") {
    if (s.streak.freezes >= MAX_FREEZES) return { ok: false, reason: "full" };
    return { ok: true, state: { ...s, shells: s.shells - item.price, streak: { ...s.streak, freezes: s.streak.freezes + 1 } } };
  }
  if (s.owned.includes(item.id)) return { ok: false, reason: "owned" };
  return { ok: true, state: { ...s, shells: s.shells - item.price, owned: [...s.owned, item.id], outfit: item.id } };
}

export function wear(s: GameState, outfit: OtterAccessory): GameState {
  if (outfit !== "none" && (!isAccessory(outfit) || !s.owned.includes(outfit))) return s;
  return { ...s, outfit };
}

export function streakNow(s: GameState, today: string | null): number {
  return displayStreak(s.streak, today);
}

export function xpTodayNow(s: GameState, today: string | null): number {
  return today && s.today.day === today ? s.today.xp : today ? 0 : s.today.xp;
}

/** Parse stored JSON defensively: unknown or broken data falls back to defaults. */
export function parseState(raw: string | null): GameState {
  if (!raw) return INITIAL_STATE;
  try {
    const data = JSON.parse(raw) as Partial<GameState>;
    if (data?.version !== 1) return INITIAL_STATE;
    return { ...INITIAL_STATE, ...data } as GameState;
  } catch {
    return INITIAL_STATE;
  }
}

export { CLOSET };
