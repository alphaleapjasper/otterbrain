/** XP, shells and levels. Pure functions shared by the browser (demo) and the server. */

export const XP = {
  correct: 10,
  retry: 5,
  finish: 15,
  perfect: 10,
  tutorDaily: 5,
  /** Handing in a whole paper; plus 1 XP per mark earned. */
  paperFinish: 30,
} as const;

/** XP for a marked paper: one per mark (half marks round down), plus a bonus for how much of it was tried. */
export function paperXp(marksAwarded: number, attemptedShare = 1): number {
  const share = Math.min(1, Math.max(0, attemptedShare));
  return Math.round(XP.paperFinish * share) + Math.max(0, Math.floor(marksAwarded));
}

export const SHELLS = {
  lesson: 5,
  perfect: 5,
} as const;

export interface LessonTally {
  /** Questions in the lesson. */
  total: number;
  /** Answered correctly the first time. */
  firstTry: number;
  /** Missed at first, then fixed on the retry round. */
  retried: number;
}

export interface RewardLine {
  label: string;
  xp: number;
}

export interface LessonReward {
  xp: number;
  shells: number;
  perfect: boolean;
  breakdown: readonly RewardLine[];
}

export function lessonReward({ total, firstTry, retried }: LessonTally): LessonReward {
  if (!Number.isInteger(total) || total < 1) throw new Error("A lesson needs at least one question");
  if (firstTry < 0 || retried < 0 || firstTry + retried > total) throw new Error("Impossible lesson tally");

  const perfect = firstTry === total;
  const answers = firstTry * XP.correct + retried * XP.retry;
  const breakdown: RewardLine[] = [];
  if (answers > 0) breakdown.push({ label: "Correct answers", xp: answers });
  breakdown.push({ label: "Lesson done", xp: XP.finish });
  if (perfect) breakdown.push({ label: "Perfect lesson", xp: XP.perfect });

  return {
    xp: breakdown.reduce((sum, line) => sum + line.xp, 0),
    shells: SHELLS.lesson + (perfect ? SHELLS.perfect : 0),
    perfect,
    breakdown,
  };
}

/** Total XP needed to reach a level. Level 1 starts at 0; each gap is bigger than the last. */
export function xpToReach(level: number): number {
  if (level <= 1) return 0;
  return Math.round(100 * (level - 1) ** 1.5);
}

export interface LevelProgress {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level takes in total. */
  needed: number;
}

export function levelProgress(totalXp: number): LevelProgress {
  const xp = Number.isFinite(totalXp) && totalXp > 0 ? Math.floor(totalXp) : 0;
  let level = 1;
  while (xpToReach(level + 1) <= xp) level++;
  const start = xpToReach(level);
  return { level, into: xp - start, needed: xpToReach(level + 1) - start };
}
