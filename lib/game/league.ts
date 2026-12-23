/** Weekly leagues: small groups ranked by XP earned this week. */
import { hashString, nicknameFor } from "./nickname";
import type { OtterAccessory } from "./closet";

export const TIERS = [
  { id: "pebble", name: "Pebble", tone: "#9a8f84" },
  { id: "shell", name: "Shell", tone: "#ff6f9f" },
  { id: "pearl", name: "Pearl", tone: "#8fb8d8" },
  { id: "coral", name: "Coral", tone: "#ff7a59" },
  { id: "lagoon", name: "Lagoon", tone: "#10a296" },
  { id: "ocean", name: "Ocean", tone: "#2f8fe8" },
] as const;

export const GROUP_SIZE = 20;
export const PROMOTE = 5;
export const DEMOTE = 3;

export type Zone = "up" | "stay" | "down";

export interface LeagueEntry {
  id: string;
  nickname: string;
  xp: number;
  outfit: OtterAccessory;
  me?: boolean;
  /** A practice rival shown only in demo mode. */
  sample?: boolean;
}

export interface RankedEntry extends LeagueEntry {
  rank: number;
  zone: Zone;
}

export function zoneFor(rank: number, size: number, tier: number): Zone {
  if (rank <= PROMOTE && tier < TIERS.length - 1) return "up";
  if (rank > size - DEMOTE && tier > 0 && size > PROMOTE + DEMOTE) return "down";
  return "stay";
}

export function rankEntries(entries: readonly LeagueEntry[], tier: number): RankedEntry[] {
  const sorted = [...entries].sort((a, b) => b.xp - a.xp || (a.me ? -1 : b.me ? 1 : a.nickname.localeCompare(b.nickname)));
  return sorted.map((e, i) => ({ ...e, rank: i + 1, zone: zoneFor(i + 1, sorted.length, tier) }));
}

export function nextTier(tier: number, zone: Zone): number {
  if (zone === "up") return Math.min(tier + 1, TIERS.length - 1);
  if (zone === "down") return Math.max(tier - 1, 0);
  return tier;
}

const OUTFITS: readonly OtterAccessory[] = ["none", "cap", "glasses", "scarf", "flower", "none", "crown"];

/**
 * Practice rivals for demo mode only. They are labelled as samples in the UI.
 * `progress` is how far through the week we are (0..1), so their XP grows over the week.
 */
export function sampleRivals(week: string, tier: number, progress: number): LeagueEntry[] {
  return Array.from({ length: GROUP_SIZE - 1 }, (_, i) => {
    const seed = hashString(`${week}:${tier}:${i}`);
    const target = 60 + (seed % 500) + tier * 60;
    return {
      id: `sample-${i}`,
      nickname: nicknameFor(seed),
      xp: Math.round(target * Math.min(1, Math.max(0, progress))),
      outfit: OUTFITS[seed % OUTFITS.length],
      sample: true,
    };
  });
}
