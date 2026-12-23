import { describe, expect, it } from "vitest";
import { noteBounds, notesIn, SYMBOL_GROUPS, typedIn, type TextNote } from "../text-notes";

const note = (over: Partial<TextNote>): TextNote => ({ id: "a", x: 100, y: 100, text: "42", color: "#000", size: 30, ...over });

describe("text notes", () => {
  it("sizes a note from its longest line and line count", () => {
    const b = noteBounds(note({ text: "12 cm\n3" }));
    expect(b.h).toBeCloseTo(2 * 30 * 1.25);
    expect(b.w).toBeGreaterThan(noteBounds(note({ text: "3" })).w);
  });

  it("finds notes that overlap a question box and ignores empty ones", () => {
    const box = [0.1, 0.1, 0.2, 0.1] as const; // 100..300 × 100..200 on a 1000×1000 page
    const notes = [note({ id: "in" }), note({ id: "out", y: 600 }), note({ id: "blank", text: "  " }), note({ id: "edge", x: 60, text: "1234" })];
    expect(notesIn(notes, box, 1000, 1000).map((n) => n.id)).toEqual(["in", "edge"]);
  });

  it("reads typed text top to bottom, then left to right", () => {
    const box = [0, 0, 1, 1] as const;
    const notes = [note({ id: "2", y: 300, text: "= 81 cm²" }), note({ id: "1", y: 100, text: " 9 × 9 " }), note({ id: "3", x: 10, y: 300, text: "Area" })];
    expect(typedIn(notes, box, 1000, 1000)).toBe("9 × 9\nArea\n= 81 cm²");
  });

  it("offers maths, units, science and writing symbols", () => {
    expect(SYMBOL_GROUPS.map((g) => g.name)).toEqual(["Maths", "Units", "Science", "Writing"]);
    expect(SYMBOL_GROUPS[0].keys).toEqual(expect.arrayContaining(["×", "÷", "½"]));
  });
});
