import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Every text and background pair the interface uses must stay readable, day and night. */
const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const read = (text: string) => Object.fromEntries([...text.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
const day = read(css.slice(0, css.indexOf("/* Night.")));
const nightStart = css.indexOf(':root[data-theme="dark"]');
const night = { ...day, ...read(css.slice(nightStart, css.indexOf("@theme inline"))) };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const PAIRS: [string, string][] = [
  ...["ink", "ink-2", "ink-3"].flatMap((t) => ["page", "card", "raised"].map((b) => [t, b] as [string, string])),
  ...["sun-soft", "sky-soft", "bad-soft", "accent-soft"].flatMap((b) => ["ink", "ink-2"].map((t) => [t, b] as [string, string])),
  ["sun-ink", "sun"], ["accent-ink", "accent"], ["bad-ink", "bad"], ["sky-ink", "sky"], ["accent-text", "accent-soft"], ["accent-text", "card"], ["bad-text", "bad-soft"], ["bad-text", "card"], ["bad-text", "page"],
  ["sky-text", "sky-soft"], ["flame-text", "flame-soft"], ["maths-text", "maths-soft"], ["science-text", "science-soft"], ["english-text", "english-soft"],
];

describe.each([["day", day], ["night", night]] as const)("%s colours", (_, theme) => {
  it.each(PAIRS)("%s on %s", (text, back) => {
    expect(contrast(theme[text], theme[back])).toBeGreaterThanOrEqual(4.5);
  });
});
