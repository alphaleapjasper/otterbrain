import { describe, expect, it } from "vitest";
import { tidyBoxes, type BoxedQuestion } from "../boxes";

const q = (n: string, page: number, box: [number, number, number, number]): BoxedQuestion => ({ n, page, box });

describe("tidyBoxes", () => {
  const out = tidyBoxes([q("4", 2, [0.12, 0.03, 0.65, 0.45]), q("5", 2, [0.12, 0.52, 0.48, 0.36]), q("6", 3, [0.2, 0.4, 0.5, 0.1])]);
  const [four, five, six] = out.map((x) => x.box);

  it("widens every box to the page's text width", () => {
    for (const b of [four, five, six]) {
      expect(b[0]).toBeCloseTo(0.04);
      expect(b[0] + b[2]).toBeCloseTo(0.96);
    }
  });

  it("runs each question down to the next one, without overlapping", () => {
    expect(four[1] + four[3]).toBeLessThan(five[1]);
    expect(five[1] - (four[1] + four[3])).toBeLessThan(0.01);
  });

  it("runs the last question on a page down to the footer", () => {
    expect(five[1] + five[3]).toBeCloseTo(0.955);
    expect(six[1] + six[3]).toBeCloseTo(0.955);
  });

  it("keeps the order and other fields, and never shrinks a box that was already wider", () => {
    expect(out.map((x) => x.n)).toEqual(["4", "5", "6"]);
    const wide = tidyBoxes([q("1", 0, [0.01, 0.1, 0.98, 0.2])])[0].box;
    expect(wide[0]).toBeCloseTo(0.01);
    expect(wide[0] + wide[2]).toBeCloseTo(0.99);
  });
});
