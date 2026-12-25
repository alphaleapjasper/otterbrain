import { describe, expect, it } from "vitest";
import { isPartOf } from "../numbering";

describe("isPartOf", () => {
  it.each([
    ["13a", "13"],
    ["P2-6b", "P2-6"],
    ["P2-6bi", "P2-6"],
    ["P2-6bii", "P2-6b"],
    ["7iv", "7"],
  ])("%s is a part of %s", (n, stem) => expect(isPartOf(n, stem)).toBe(true));

  it.each([
    ["P2-6bii", "P2-6bi"],
    ["P2-6biii", "P2-6bii"],
    ["7ii", "7i"],
    ["13", "1"],
    ["13a", "13a"],
    ["P2-6a", "6"],
  ])("%s is not a part of %s", (n, stem) => expect(isPartOf(n, stem)).toBe(false));
});
