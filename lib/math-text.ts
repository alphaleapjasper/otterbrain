/**
 * "$" marks maths in our text, and it is also money. The maths parser gets both `$\$50$` and
 * "costs $5 and $7" wrong, so money is written out safely before the text reaches it.
 */
const MONEY_ONLY = /^\s*(?:S\s*)?\\\$\s*([\d,]+(?:\.\d+)?)\s*$/;
/** A number followed by ordinary words is a price; a number followed by maths is maths. */
const STARTS_LIKE_PRICE = /^\d[\d,]*(?:\.\d+)?(?:\s+[A-Za-z]{2,}|[.,;:?!)]+\s+\S)/;

/** Where the maths opened at `from` ends: the next "$" that isn't escaped, or -1. */
function closing(text: string, from: number, delim: string): number {
  for (let i = from; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text.startsWith(delim, i)) return i;
  }
  return -1;
}

export function tidyMoney(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "\\") {
      out += text.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (text[i] !== "$") {
      out += text[i++];
      continue;
    }
    const delim = text.startsWith("$$", i) ? "$$" : "$";
    const start = i + delim.length;
    const end = closing(text, start, delim);
    const inner = end === -1 ? "" : text.slice(start, end);
    // Between two prices the next "$" follows a space ("$5 and $7"); real maths closes tight ("$5 + 7$").
    if (end === -1 || (delim === "$" && STARTS_LIKE_PRICE.test(inner) && /(?:[\s(]|\bS)$/.test(inner))) {
      // A lone "$", or the start of a price: show the sign itself.
      out += delim === "$$" ? "\\$\\$" : "\\$";
      i = start;
      continue;
    }
    const price = MONEY_ONLY.exec(inner);
    out += price ? "\\$" + price[1] : delim + inner.split("\\$").join("\\text{\\textdollar}") + delim;
    i = end + delim.length;
  }
  return out;
}

export function isMoney(unit: string | undefined): boolean {
  return /^S?\$$/.test(unit?.trim() ?? "");
}

/** "$25" for money, "25 cm" for everything else. */
export function withUnit(value: string, unit: string | undefined): string {
  if (!unit) return value;
  return isMoney(unit) ? "$" + value : `${value} ${unit}`;
}
