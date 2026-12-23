/** Streak maths on Singapore calendar days (UTC+8, no daylight saving). */

export const MAX_FREEZES = 2;
export const FREEZE_EVERY = 7;
const SG_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" for the Singapore calendar day of an instant. */
export function sgDay(at: Date): string {
  return new Date(at.getTime() + SG_OFFSET_MS).toISOString().slice(0, 10);
}

function dayNumber(day: string): number {
  return Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
}

export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

export function addDays(day: string, n: number): string {
  return new Date((dayNumber(day) + n) * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday that starts the week containing `day`. */
export function weekKey(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
}

export interface StreakState {
  count: number;
  lastDay: string | null;
  freezes: number;
}

export interface StreakChange {
  state: StreakState;
  /** The streak went up today. */
  extended: boolean;
  /** The old streak could not be saved and a new one started. */
  broken: boolean;
  usedFreezes: number;
  earnedFreeze: boolean;
}

/** Record that today's goal was met. */
export function meetGoal(prev: StreakState, today: string): StreakChange {
  if (prev.lastDay === today) {
    return { state: prev, extended: false, broken: false, usedFreezes: 0, earnedFreeze: false };
  }
  const gap = prev.lastDay ? daysBetween(prev.lastDay, today) : Infinity;
  const missed = gap - 1;
  let count: number;
  let freezes = prev.freezes;
  let usedFreezes = 0;
  let broken = false;

  if (gap === 1) {
    count = prev.count + 1;
  } else if (Number.isFinite(missed) && missed > 0 && missed <= freezes) {
    usedFreezes = missed;
    freezes -= missed;
    count = prev.count + 1;
  } else {
    broken = prev.count > 0;
    count = 1;
  }

  const earnedFreeze = count % FREEZE_EVERY === 0 && freezes < MAX_FREEZES;
  if (earnedFreeze) freezes += 1;

  return { state: { count, lastDay: today, freezes }, extended: true, broken, usedFreezes, earnedFreeze };
}

/** The streak to show right now: still alive if missed days can be covered by freezes. */
export function displayStreak(state: StreakState, today: string | null): number {
  if (!state.lastDay || state.count === 0) return 0;
  if (!today) return state.count;
  const missed = daysBetween(state.lastDay, today) - 1;
  return missed <= state.freezes ? state.count : 0;
}
