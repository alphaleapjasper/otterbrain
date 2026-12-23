/**
 * League nicknames. Picked from fixed, kid-safe word lists so no real names or
 * typed text ever appear on a leaderboard.
 */
export const ADJECTIVES = [
  "Brave", "Bright", "Clever", "Cosy", "Daring", "Eager", "Fuzzy", "Gentle", "Happy", "Jolly",
  "Kind", "Lucky", "Merry", "Nimble", "Plucky", "Quick", "Sunny", "Swift", "Witty", "Zippy",
] as const;

export const ANIMALS = [
  "Otter", "Pangolin", "Hornbill", "Kingfisher", "Turtle", "Heron", "Dugong", "Gecko",
  "Squirrel", "Mudskipper", "Seahorse", "Mousedeer", "Dolphin", "Owl", "Crab", "Butterfly",
] as const;

const NICKNAME_RE = new RegExp(`^(${ADJECTIVES.join("|")}) (${ANIMALS.join("|")}) [1-9]\\d{2}$`);

/** Deterministic nickname for a non-negative integer seed. */
export function nicknameFor(seed: number): string {
  const n = Math.abs(Math.floor(seed));
  const adj = ADJECTIVES[n % ADJECTIVES.length];
  const animal = ANIMALS[Math.floor(n / ADJECTIVES.length) % ANIMALS.length];
  const num = 100 + (Math.floor(n / (ADJECTIVES.length * ANIMALS.length)) % 900);
  return `${adj} ${animal} ${num}`;
}

export function randomNickname(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return nicknameFor(buf[0]);
}

export function isValidNickname(name: string): boolean {
  return NICKNAME_RE.test(name);
}

/** Small stable string hash (FNV-1a) for seeding. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
