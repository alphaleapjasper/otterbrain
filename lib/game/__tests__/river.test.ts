import { describe, expect, it } from "vitest";
// The art scripts are plain JavaScript; this checks the app and the pictures use the same river.
import { SPAN, WORLDS, riverX } from "../../../scripts/art/scenes.mjs";
import { SUBJECTS } from "@/lib/syllabus";
import { TILE_HEIGHT, riverOffset, stonePoints, tileFor } from "../river";

describe("river map", () => {
  it.each(SUBJECTS.flatMap((s) => [0, 1, 2].map((i) => [s.id, i] as const)))("%s tile %i follows the rendered river", (subject, unit) => {
    const look = (WORLDS as Record<string, { look: object }>)[tileFor(subject, unit)].look;
    for (const y of [0, 120, 300, 450, 640, 900]) {
      const z = (y / TILE_HEIGHT - 0.5) * SPAN;
      expect(riverOffset(subject, unit, y)).toBeCloseTo(riverX(look, z) * 100, 5);
    }
  });
  it("joins up where one tile meets the next", () => {
    for (const s of SUBJECTS) for (const i of [0, 1, 2]) {
      expect(riverOffset(s.id, i, 0)).toBeCloseTo(0, 6);
      expect(riverOffset(s.id, i, TILE_HEIGHT)).toBeCloseTo(0, 6);
    }
  });
  it("keeps every stone inside its tile, with room for a phone screen", () => {
    for (const s of SUBJECTS) for (const i of [0, 1, 2]) for (const p of stonePoints(s.id, i)) {
      expect(Math.abs(p.x)).toBeLessThan(110);
      expect(p.y).toBeLessThan(TILE_HEIGHT - 60);
    }
  });
});
