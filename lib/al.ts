/**
 * PSLE Achievement Levels for standard subjects, from MOE's published mark ranges.
 * A practice paper only shows which band its marks would fall in; it is not a prediction.
 */
export type AL = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const AL_BANDS: readonly { al: AL; from: number; range: string }[] = [
  { al: 1, from: 90, range: "90 and above" },
  { al: 2, from: 85, range: "85 to 89" },
  { al: 3, from: 80, range: "80 to 84" },
  { al: 4, from: 75, range: "75 to 79" },
  { al: 5, from: 65, range: "65 to 74" },
  { al: 6, from: 45, range: "45 to 64" },
  { al: 7, from: 20, range: "20 to 44" },
  { al: 8, from: 0, range: "below 20" },
];

/** Band for a score out of 100. Bands are whole marks, so 89.9 is still AL2. */
export function alFor(percent: number): AL {
  const p = Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
  return AL_BANDS.find((b) => p >= b.from)?.al ?? 8;
}

/** With less than half a paper tried, a band says more about the blanks than the student. */
export const ENOUGH_FOR_BAND = 0.5;
export const canBand = (attempted: number, questions: number): boolean => questions > 0 && attempted / questions >= ENOUGH_FOR_BAND;

export interface NextBand {
  al: AL;
  /** Marks still needed on this paper, in halves. */
  marks: number;
}

/** How many more marks on this paper would reach the next band up, or null at AL1. */
export function nextBand(awarded: number, total: number): NextBand | null {
  if (total <= 0) return null;
  const now = alFor((awarded / total) * 100);
  if (now === 1) return null;
  const target = AL_BANDS[now - 2];
  const needed = Math.ceil((target.from / 100) * total * 2) / 2;
  return { al: target.al, marks: Math.max(0.5, needed - awarded) };
}
