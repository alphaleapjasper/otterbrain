/**
 * Where things sit on the river map. The curve matches the one the tiles are rendered with
 * (scripts/art/scenes.mjs), so stones always land in the water. Units are CSS pixels.
 */
import { NODES_PER_UNIT } from "./path";
import type { SubjectId } from "@/lib/syllabus";

export const TILE_HEIGHT = 900;
export const TILE_WIDTH = 1800;
const PX_PER_UNIT = 100;

type Bend = { swing: number; single: boolean };
const S_RIGHT: Bend = { swing: 0.72, single: false };
const S_LEFT: Bend = { swing: -0.72, single: false };

const BENDS: Record<SubjectId, readonly [Bend, Bend, Bend]> = {
  maths: [S_RIGHT, S_LEFT, { swing: 0.62, single: true }],
  science: [S_RIGHT, S_LEFT, { swing: -0.62, single: true }],
  english: [S_RIGHT, S_LEFT, { swing: 0.62, single: true }],
};

/** Each subject has three tiles, used in turn. */
export function tileFor(subject: SubjectId, unitIndex: number): string {
  return `${subject}-${"abc"[unitIndex % 3]}`;
}

/** How far the middle of the river is from the middle of the tile, `y` px down from its top. */
export function riverOffset(subject: SubjectId, unitIndex: number, y: number): number {
  const bend = BENDS[subject][unitIndex % 3];
  const u = Math.min(1, Math.max(0, y / TILE_HEIGHT));
  const w = Math.sin(Math.PI * u) ** 2;
  return PX_PER_UNIT * bend.swing * (bend.single ? w : 1.54 * Math.sin(2 * Math.PI * u) * w);
}

const FIRST_STONE = 262;
const STONE_GAP = 132;

export interface StonePoint {
  x: number;
  y: number;
}

/** The centre of each stone in a unit, from the middle-top of its tile. */
export function stonePoints(subject: SubjectId, unitIndex: number): readonly StonePoint[] {
  return Array.from({ length: NODES_PER_UNIT }, (_, i) => {
    const y = FIRST_STONE + i * STONE_GAP;
    return { x: Math.round(riverOffset(subject, unitIndex, y)), y };
  });
}
