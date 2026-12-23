import { z } from "zod";
import { SUBJECTS } from "@/lib/syllabus";
import { BADGES } from "./badges";
import { INITIAL_STATE, type GameState } from "./state";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const count = z.number().int().min(0).max(10_000_000);
const outfit = z.enum(["none", "cap", "glasses", "scarf", "crown", "flower"]);
const badgeIds = new Set(BADGES.map((b) => b.id));

/** Checks progress sent by a browser before it is saved. Unknown badges are dropped, not rejected. */
export const gameStateSchema = z.object({
  version: z.literal(1),
  savedAt: z.number().int().min(0).default(0),
  onboarded: z.boolean(),
  grade: z.enum(["P5", "P6"]),
  subject: z.enum(SUBJECTS.map((s) => s.id) as [GameState["subject"], ...GameState["subject"][]]),
  dailyGoal: z.union([z.literal(30), z.literal(50), z.literal(100), z.literal(200)]),
  nickname: z.string().max(40),
  leaderboard: z.boolean(),
  xp: count,
  shells: count,
  today: z.object({ day, xp: count, tutorBonus: z.boolean() }),
  week: z.object({ key: day, xp: count, tier: z.number().int().min(0).max(5) }),
  streak: z.object({ count, lastDay: day, freezes: z.number().int().min(0).max(5) }),
  bestStreak: count,
  lastActiveDay: day,
  lessonsDone: count,
  perfectLessons: count,
  questionsAnswered: count,
  photoQuestions: count,
  championDay: z.boolean(),
  comeback: z.boolean(),
  papersDone: count,
  bestPaperPercent: z.number().min(0).max(100),
  fishCaught: count.default(0),
  path: z.record(z.string().max(60), z.number().int().min(0).max(5)),
  badges: z.array(z.string().max(40)).max(200).transform((b) => b.filter((id) => badgeIds.has(id))),
  owned: z.array(outfit).max(20),
  outfit,
});

/** Reads saved progress, filling in fields added since it was stored. Null when it can't be trusted. */
export function readState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== "object") return null;
  const parsed = gameStateSchema.safeParse({ ...INITIAL_STATE, ...raw });
  return parsed.success ? (parsed.data as GameState) : null;
}
