/**
 * Joins two copies of one student's progress, e.g. a phone and a laptop.
 * Things that only grow take the larger value; choices (goal, outfit, shells) follow the newer copy.
 * Joining is safe to repeat: merge(a, merge(a, b)) equals merge(a, b).
 */
import { NODES_PER_UNIT, findUnit, type PathProgress } from "./path";
import type { GameState } from "./state";
import type { StreakState } from "./streak";

function mergePath(a: PathProgress, b: PathProgress): PathProgress {
  const out: Record<string, number> = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!findUnit(id)) continue;
    out[id] = Math.min(NODES_PER_UNIT, Math.max(a[id] ?? 0, b[id] ?? 0));
  }
  return out;
}

function mergeStreak(a: StreakState, b: StreakState): StreakState {
  const da = a.lastDay ?? "", db = b.lastDay ?? "";
  if (da !== db) return da > db ? a : b;
  return a.count >= b.count ? a : b;
}

const later = (a: string | null, b: string | null): string | null => ((a ?? "") >= (b ?? "") ? a : b);
const union = <T>(a: readonly T[], b: readonly T[]): readonly T[] => [...new Set([...a, ...b])];

export function mergeStates(a: GameState, b: GameState): GameState {
  const newer = a.savedAt >= b.savedAt ? a : b;
  const sameDay = a.today.day === b.today.day;
  const sameWeek = a.week.key === b.week.key;
  return {
    ...newer,
    onboarded: a.onboarded || b.onboarded,
    xp: Math.max(a.xp, b.xp),
    today: sameDay
      ? { day: a.today.day, xp: Math.max(a.today.xp, b.today.xp), tutorBonus: a.today.tutorBonus || b.today.tutorBonus }
      : later(a.today.day, b.today.day) === a.today.day ? a.today : b.today,
    week: sameWeek ? { ...newer.week, xp: Math.max(a.week.xp, b.week.xp) } : later(a.week.key, b.week.key) === a.week.key ? a.week : b.week,
    streak: mergeStreak(a.streak, b.streak),
    bestStreak: Math.max(a.bestStreak, b.bestStreak),
    lastActiveDay: later(a.lastActiveDay, b.lastActiveDay),
    lessonsDone: Math.max(a.lessonsDone, b.lessonsDone),
    perfectLessons: Math.max(a.perfectLessons, b.perfectLessons),
    questionsAnswered: Math.max(a.questionsAnswered, b.questionsAnswered),
    photoQuestions: Math.max(a.photoQuestions, b.photoQuestions),
    championDay: a.championDay || b.championDay,
    comeback: a.comeback || b.comeback,
    papersDone: Math.max(a.papersDone, b.papersDone),
    bestPaperPercent: Math.max(a.bestPaperPercent, b.bestPaperPercent),
    fishCaught: Math.max(a.fishCaught, b.fishCaught),
    path: mergePath(a.path, b.path),
    badges: union(a.badges, b.badges),
    owned: union(a.owned, b.owned),
    savedAt: Math.max(a.savedAt, b.savedAt),
  };
}
