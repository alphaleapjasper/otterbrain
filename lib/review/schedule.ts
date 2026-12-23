/**
 * Second catch: a missed question swims back after 1 day, then 3, 7 and 16.
 * Getting it right moves it along; missing it again starts it over. Four right in a row and it is caught.
 */
import { addDays } from "@/lib/game/streak";

export const GAPS = [1, 3, 7, 16] as const;
export const REVIEW_SIZE = 8;

export interface ReviewState {
  box: number;
  dueOn: string;
  misses: number;
  caught: boolean;
}

export function firstMiss(today: string): ReviewState {
  return { box: 0, dueOn: addDays(today, GAPS[0]), misses: 1, caught: false };
}

/** The question was missed again in ordinary practice, or answered in a review. */
export function afterAnswer(prev: Pick<ReviewState, "box" | "misses">, correct: boolean, today: string): ReviewState {
  if (!correct) return { box: 0, dueOn: addDays(today, GAPS[0]), misses: prev.misses + 1, caught: false };
  const box = prev.box + 1;
  if (box >= GAPS.length) return { box: GAPS.length, dueOn: today, misses: prev.misses, caught: true };
  return { box, dueOn: addDays(today, GAPS[box]), misses: prev.misses, caught: false };
}
