import { cropRect } from "./crop";

/** A typed text box placed on a page, in the page's own pixel coordinates (top-left corner). */
export interface TextNote {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  /** Font size in page pixels. */
  size: number;
}

/** About 15 pt on a 150 dpi page. */
export const NOTE_SIZE = 34;
export const LINE_HEIGHT = 1.25;
/** Average glyph width as a share of the font size, for a rough box when no layout is available. */
const CHAR_WIDTH = 0.58;

/** Approximate box a note covers, in page pixels. */
export function noteBounds(n: Pick<TextNote, "x" | "y" | "text" | "size">) {
  const lines = n.text.split("\n");
  const longest = Math.max(1, ...lines.map((l) => [...l].length));
  return { x: n.x, y: n.y, w: longest * n.size * CHAR_WIDTH, h: lines.length * n.size * LINE_HEIGHT };
}

/** Non-empty notes whose box overlaps a question box (normalised 0–1). */
export function notesIn(
  notes: readonly TextNote[],
  box: readonly [number, number, number, number],
  pageW: number,
  pageH: number,
): TextNote[] {
  const r = cropRect(box, pageW, pageH);
  return notes.filter((n) => {
    if (!n.text.trim()) return false;
    const b = noteBounds(n);
    return b.x < r.sx + r.sw && b.x + b.w > r.sx && b.y < r.sy + r.sh && b.y + b.h > r.sy;
  });
}

/** What the student typed inside a question box, read top to bottom, left to right. */
export function typedIn(notes: readonly TextNote[], box: readonly [number, number, number, number], pageW: number, pageH: number): string {
  return notesIn(notes, box, pageW, pageH)
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((n) => n.text.trim())
    .join("\n")
    .slice(0, 600);
}

/** Symbol keys for the text box keyboard, grouped so a P1 child can find them. */
export const SYMBOL_GROUPS = [
  {
    name: "Maths",
    keys: ["+", "−", "×", "÷", "=", "/", "(", ")", ".", ",", "%", "$", "<", ">", "≠", "≈", "½", "¼", "¾", "⅓", "²", "³", "√", "π", "∠", "°", "…"],
  },
  {
    name: "Units",
    keys: ["cm", "m", "km", "g", "kg", "ml", "ℓ", "cm²", "m²", "cm³", "m³", "h", "min", "s", "°C", "$", "¢", "a.m.", "p.m."],
  },
  {
    name: "Science",
    keys: ["→", "←", "↑", "↓", "°C", "+", "−", "✓", "✗", "%", "g", "kg", "ml", "cm", "cm³", "h", "min"],
  },
  {
    name: "Writing",
    keys: [".", ",", "?", "!", "'", "\"", ":", ";", "-", "—", "(", ")", "&", "…"],
  },
] as const;
