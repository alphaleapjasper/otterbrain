/** A marked JPEG crop, base64. Long edge ≤ 1568 px at quality 0.85 stays well under this. */
export const MAX_IMAGE_CHARS = 2_400_000;
export const DEMO_ATTEMPT = "demo";

export function dailyPaperLimit(): number {
  const n = Number(process.env.DAILY_PAPER_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 3;
}

/** Base64 that decodes to a JPEG (starts with FF D8 FF). */
export function isJpegBase64(s: string): boolean {
  return s.length <= MAX_IMAGE_CHARS && /^[A-Za-z0-9+/]+={0,2}$/.test(s) && s.startsWith("/9j/");
}
