/**
 * While a reply streams in, a half-written maths span like "$\frac{3}{" must not
 * reach the renderer, or the raw source flashes on screen. This splits streamed
 * text into the part that is safe to render and a pending tail held back until
 * its closing delimiter arrives.
 */
export interface SettledSplit {
  settled: string;
  pending: string;
}

export function splitSettled(text: string): SettledSplit {
  let i = 0;
  let openAt = -1;
  let openDelim = "";
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\") {
      // An escaped dollar is money, inside maths or out.
      i += 2;
      continue;
    }
    if (ch === "$") {
      const delim = text[i + 1] === "$" ? "$$" : "$";
      if (openAt === -1) {
        openAt = i;
        openDelim = delim;
        i += delim.length;
        continue;
      }
      if (delim === openDelim || (openDelim === "$" && delim === "$$")) {
        if (openDelim === "$" && delim === "$$") {
          // "$...$$" closes inline then opens a new block at the second $.
          openAt = -1;
          openDelim = "";
          i += 1;
          continue;
        }
        openAt = -1;
        openDelim = "";
        i += delim.length;
        continue;
      }
      i += 1;
      continue;
    }
    i += 1;
  }
  if (openAt === -1) return { settled: text, pending: "" };
  return { settled: text.slice(0, openAt), pending: text.slice(openAt) };
}
