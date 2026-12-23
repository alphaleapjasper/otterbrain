// No imports, so the ingest script (plain Node) can load this file directly.

export type Box = [number, number, number, number];

export interface BoxedQuestion {
  n: string;
  page: number;
  box: Box;
}

/** Text area of a scanned A4 page, as fractions of the page. */
const LEFT = 0.04;
const RIGHT = 0.96;
/** Where the last question on a page stops at the latest (above the footer). */
const BOTTOM = 0.955;
const PAD_TOP = 0.012;
const GAP = 0.004;

const round = (v: number) => Math.round(v * 1000) / 1000;

/**
 * AI-found boxes are often too narrow or stop short of a diagram. Exam pages are
 * one column, so each question really runs across the whole text width and down
 * to where the next question on the page starts (or the footer, for the last one).
 */
export function tidyBoxes<T extends BoxedQuestion>(questions: readonly T[]): T[] {
  const byPage = new Map<number, T[]>();
  for (const q of questions) byPage.set(q.page, [...(byPage.get(q.page) ?? []), q]);

  const tidy = new Map<T, Box>();
  for (const qs of byPage.values()) {
    const sorted = [...qs].sort((a, b) => a.box[1] - b.box[1]);
    sorted.forEach((q, i) => {
      const [x, y, w, h] = q.box;
      const prev = sorted[i - 1];
      const next = sorted[i + 1];
      const top = Math.max(prev ? prev.box[1] + GAP : 0.01, y - PAD_TOP);
      const bottom = next ? Math.max(top + 0.02, next.box[1] - PAD_TOP - GAP) : Math.max(Math.min(y + h + 0.02, 0.99), BOTTOM);
      const left = Math.min(LEFT, x);
      const right = Math.max(RIGHT, x + w);
      tidy.set(q, [round(left), round(top), round(Math.min(1, right) - left), round(Math.min(1, bottom) - top)]);
    });
  }
  return questions.map((q) => ({ ...q, box: tidy.get(q) ?? q.box }));
}
