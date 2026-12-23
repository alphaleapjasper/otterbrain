/** Badges: original names, earned from real activity only. */
import type { SubjectId } from "@/lib/syllabus";

export type BadgeTone = "xp" | "flame" | "accent" | "shell" | "sky" | "maths" | "science" | "english";

export interface BadgeStats {
  lessonsDone: number;
  perfectLessons: number;
  bestStreak: number;
  questionsAnswered: number;
  photoQuestions: number;
  unitsDone: Readonly<Partial<Record<SubjectId, number>>>;
  level: number;
  /** Came back and finished a lesson after 3+ days away. */
  comeback: boolean;
  papersDone: number;
  bestPaperPercent: number;
  /** Missed questions answered right in a later review. */
  fishCaught: number;
  /** Met a 100 XP daily goal at least once. */
  championDay: boolean;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  tone: BadgeTone;
  earned: (s: BadgeStats) => boolean;
}

const units = (s: BadgeStats) => Object.values(s.unitsDone).reduce((a, b) => a + (b ?? 0), 0);

export const BADGES: readonly Badge[] = [
  { id: "first-splash", name: "First Splash", description: "Finish your first lesson", icon: "waves", tone: "sky", earned: (s) => s.lessonsDone >= 1 },
  { id: "busy-paws", name: "Busy Paws", description: "Finish 10 lessons", icon: "footprints", tone: "accent", earned: (s) => s.lessonsDone >= 10 },
  { id: "river-regular", name: "River Regular", description: "Finish 50 lessons", icon: "sailboat", tone: "sky", earned: (s) => s.lessonsDone >= 50 },
  { id: "clean-catch", name: "Clean Catch", description: "Get every question right first time", icon: "target", tone: "accent", earned: (s) => s.perfectLessons >= 1 },
  { id: "sharpshooter", name: "Sharpshooter", description: "Have 10 perfect lessons", icon: "crosshair", tone: "maths", earned: (s) => s.perfectLessons >= 10 },
  { id: "warming-up", name: "Warming Up", description: "Reach a 3-day streak", icon: "flame", tone: "flame", earned: (s) => s.bestStreak >= 3 },
  { id: "on-fire", name: "On Fire", description: "Reach a 7-day streak", icon: "flame-kindling", tone: "flame", earned: (s) => s.bestStreak >= 7 },
  { id: "unstoppable", name: "Unstoppable", description: "Reach a 30-day streak", icon: "rocket", tone: "flame", earned: (s) => s.bestStreak >= 30 },
  { id: "century", name: "Century", description: "Answer 100 questions", icon: "hash", tone: "xp", earned: (s) => s.questionsAnswered >= 100 },
  { id: "question-hunter", name: "Question Hunter", description: "Answer 500 questions", icon: "search-check", tone: "xp", earned: (s) => s.questionsAnswered >= 500 },
  { id: "snap-solver", name: "Snap Solver", description: "Ask Kaki about a photo of a question", icon: "camera", tone: "shell", earned: (s) => s.photoQuestions >= 1 },
  { id: "unit-champ", name: "Unit Champ", description: "Finish a whole unit", icon: "trophy", tone: "xp", earned: (s) => units(s) >= 1 },
  { id: "number-explorer", name: "Number Explorer", description: "Finish 3 Maths units", icon: "calculator", tone: "maths", earned: (s) => (s.unitsDone.maths ?? 0) >= 3 },
  { id: "lab-explorer", name: "Lab Explorer", description: "Finish 3 Science units", icon: "flask-conical", tone: "science", earned: (s) => (s.unitsDone.science ?? 0) >= 3 },
  { id: "word-wizard", name: "Word Wizard", description: "Finish 3 English units", icon: "book-a", tone: "english", earned: (s) => (s.unitsDone.english ?? 0) >= 3 },
  { id: "rising-star", name: "Rising Star", description: "Reach level 5", icon: "star", tone: "xp", earned: (s) => s.level >= 5 },
  { id: "paper-pioneer", name: "Paper Pioneer", description: "Hand in your first exam paper", icon: "file-check", tone: "english", earned: (s) => s.papersDone >= 1 },
  { id: "ace-paper", name: "Ace Paper", description: "Score 90% or more on a paper", icon: "award", tone: "xp", earned: (s) => s.bestPaperPercent >= 90 },
  { id: "second-catch", name: "Second Catch", description: "Fix 10 questions that got away", icon: "fish", tone: "sky", earned: (s) => s.fishCaught >= 10 },
  { id: "welcome-back", name: "Welcome Back", description: "Return after a break and finish a lesson", icon: "heart-handshake", tone: "shell", earned: (s) => s.comeback },
  { id: "champion-day", name: "Champion Day", description: "Hit a 100 XP daily goal", icon: "medal", tone: "xp", earned: (s) => s.championDay },
];

export function earnedBadgeIds(stats: BadgeStats): string[] {
  return BADGES.filter((b) => b.earned(stats)).map((b) => b.id);
}

export function findBadge(id: string): Badge | undefined {
  return BADGES.find((b) => b.id === id);
}
