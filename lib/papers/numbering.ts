// No imports, so the ingest script (plain Node) can load this file directly.

/**
 * Whether question `n` is a part of `stem`: "13a" of "13", "6bii" of "6b".
 * Parts nest as number, letter, then roman numeral, so "6bii" sits beside
 * "6bi" even though its text begins with it.
 */
export function isPartOf(n: string, stem: string): boolean {
  if (!n.startsWith(stem)) return false;
  const rest = n.slice(stem.length);
  if (/\d$/.test(stem)) return /^[a-z]/.test(rest);
  if (/\d[a-h]$/.test(stem)) return /^[ivx]/.test(rest);
  return false;
}
