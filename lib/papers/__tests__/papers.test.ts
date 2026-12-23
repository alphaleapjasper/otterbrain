import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { catalogSchema, manifestSchema, questionLabel, toPublicPaper, type QuestionKey } from "../schema";
import { clampMark, markByKey, markDemo, scorePaper, type AiMark } from "../marking";
import { cropRect, hasInkIn, strokePath, strokesIn, type Stroke } from "../crop";

const ROOT = path.join(process.cwd(), "content", "papers");
const samples = readdirSync(ROOT).filter((d) => d.startsWith("sample-"));
const allPapers = readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const q = (over: Partial<QuestionKey>): QuestionKey => ({
  n: "1",
  page: 0,
  box: [0.1, 0.1, 0.5, 0.2],
  kind: "short",
  marks: 2,
  answer: "81|81 cm²",
  working: "9 × 9 = 81",
  ...over,
});

describe("paper content", () => {
  it("has valid manifests (samples and ingested papers) whose public copy hides the answers", () => {
    expect(samples.length).toBeGreaterThanOrEqual(2);
    for (const id of allPapers) {
      const m = manifestSchema.parse(JSON.parse(readFileSync(path.join(ROOT, id, "manifest.json"), "utf8")));
      const pub = toPublicPaper(m, (i) => `/p/${i}`);
      const json = JSON.stringify(pub);
      expect(json).not.toContain('"answer"');
      expect(json).not.toContain('"working"');
      expect(pub.pages[0].src).toBe("/p/0");
    }
  });

  it("has a valid catalogue with unique ids, and content for every paper it offers", () => {
    const list = catalogSchema.parse(JSON.parse(readFileSync(path.join(ROOT, "index.json"), "utf8")));
    expect(new Set(list.map((p) => p.id)).size).toBe(list.length);
    // Real papers are gitignored, so only check the ones present on this machine.
    for (const p of list.filter((x) => x.available && (x.sample || existsSync(path.join(ROOT, x.id))))) {
      expect(existsSync(path.join(ROOT, p.id, "manifest.json")), p.id).toBe(true);
    }
  });

  it("rejects manifests whose marks don't add up or whose MCQ key isn't an option", () => {
    const base = JSON.parse(readFileSync(path.join(ROOT, samples[0], "manifest.json"), "utf8"));
    expect(manifestSchema.safeParse({ ...base, totalMarks: base.totalMarks + 1 }).success).toBe(false);
    const bad = { ...base, questions: base.questions.map((x: QuestionKey) => (x.kind === "mcq" ? { ...x, answer: "B" } : x)) };
    expect(manifestSchema.safeParse(bad).success).toBe(false);
  });
});

describe("markByKey", () => {
  const mcq = q({ kind: "mcq", marks: 1, answer: "3", options: 4 });

  it("marks bubbled MCQ answers", () => {
    expect(markByKey(mcq, { choice: 3 }, false)).toMatchObject({ verdict: "correct", marksAwarded: 1, correctAnswer: "(3)" });
    expect(markByKey(mcq, { choice: 1 }, false)).toMatchObject({ verdict: "wrong", marksAwarded: 0 });
  });

  it("treats no answer and no ink as blank", () => {
    expect(markByKey(q({}), undefined, false)).toMatchObject({ verdict: "blank", marksAwarded: 0 });
    expect(markByKey(q({}), { text: "   " }, false)?.verdict).toBe("blank");
  });

  it("accepts matching short answers and leaves the rest to Kaki", () => {
    expect(markByKey(q({}), { text: "81 cm²" }, false)).toMatchObject({ verdict: "correct", marksAwarded: 2 });
    expect(markByKey(q({}), { text: "80" }, false)).toBeNull();
    expect(markByKey(q({}), undefined, true)).toBeNull();
    expect(markByKey(mcq, { onPaper: true }, true)).toBeNull();
    expect(markByKey(q({ kind: "open" }), { text: "81" }, false)).toBeNull();
  });
});

describe("clampMark", () => {
  const ai = (over: Partial<AiMark>): AiMark => ({
    studentAnswer: "x",
    verdict: "partial",
    marksAwarded: 1,
    explanation: "e",
    whyWrong: "",
    tip: "",
    ...over,
  });

  it("keeps marks inside the question's range and in halves", () => {
    expect(clampMark({ marks: 3 }, ai({ marksAwarded: 9 })).marksAwarded).toBe(3);
    expect(clampMark({ marks: 3 }, ai({ marksAwarded: -2 })).marksAwarded).toBe(0);
    expect(clampMark({ marks: 3 }, ai({ marksAwarded: 1.3 })).marksAwarded).toBe(1.5);
  });

  it("makes marks agree with the verdict", () => {
    expect(clampMark({ marks: 3 }, ai({ verdict: "correct", marksAwarded: 1 })).marksAwarded).toBe(3);
    expect(clampMark({ marks: 3 }, ai({ verdict: "wrong", marksAwarded: 2 })).marksAwarded).toBe(0);
    expect(clampMark({ marks: 3 }, ai({ verdict: "partial", marksAwarded: 3 })).verdict).toBe("correct");
    expect(clampMark({ marks: 3 }, ai({ verdict: "partial", marksAwarded: 0 })).verdict).toBe("wrong");
  });
});

describe("markDemo", () => {
  it("is honest about handwriting it can't read", () => {
    const r = markDemo(q({ kind: "open", marks: 4 }), { onPaper: true }, true);
    expect(r.by).toBe("demo");
    expect(r.marksAwarded).toBe(2);
  });

  it("marks wrong typed short answers as wrong", () => {
    expect(markDemo(q({}), { text: "64" }, false)).toMatchObject({ verdict: "wrong", marksAwarded: 0 });
  });
});

describe("summaries", () => {
  it("tracks the open attempt and keeps the best score", async () => {
    const { newAttempt, summarise } = await import("../attempt-store");
    const a = { ...newAttempt("p1", 0, "a1"), answers: { "1": { choice: 2 }, "2": { text: " " } } };
    const s1 = summarise({}, a);
    expect(s1.p1).toEqual({ activeAttemptId: "a1", answered: 1 });
    const done = { ...a, status: "done" as const, score: { awarded: 8, total: 10, percent: 80, bySection: [] } };
    const s2 = summarise(summarise(s1, done), { ...done, id: "a2", score: { ...done.score, percent: 60 } });
    expect(s2.p1).toEqual({ bestPercent: 80, lastDoneAttemptId: "a2" });
  });
});

describe("scorePaper", () => {
  it("adds up marks overall and per section", () => {
    const qs = [q({ n: "1", marks: 1 }), q({ n: "2", marks: 2 }), q({ n: "3", marks: 3 })];
    const s = scorePaper(
      qs,
      [
        { title: "A", from: "1", to: "2" },
        { title: "B", from: "3", to: "3" },
      ],
      [
        { n: "1", marksAwarded: 1 },
        { n: "3", marksAwarded: 1.5 },
      ],
    );
    expect(s).toMatchObject({ awarded: 2.5, total: 6, percent: 42 });
    expect(s.bySection).toEqual([
      { title: "A", awarded: 1, total: 3 },
      { title: "B", awarded: 1.5, total: 3 },
    ]);
  });
});

describe("crop", () => {
  it("crops the box and caps the long edge", () => {
    expect(cropRect([0.1, 0.2, 0.5, 0.25], 1240, 1754)).toEqual({ sx: 124, sy: 350, sw: 620, sh: 439, width: 620, height: 439 });
    const big = cropRect([0, 0, 1, 1], 2480, 3508);
    expect(Math.max(big.width, big.height)).toBe(1568);
  });

  it("never goes outside the image", () => {
    const r = cropRect([0.9, 0.9, 0.2, 0.2], 1000, 1000);
    expect(r.sx + r.sw).toBeLessThanOrEqual(1000);
    expect(r.sy + r.sh).toBeLessThanOrEqual(1000);
  });

  it("finds ink inside a question box", () => {
    const stroke: Stroke = { id: "s", tool: "pen", color: "#000", size: 4, points: [[200, 400, 0.5], [220, 410, 0.5]] };
    expect(hasInkIn([stroke], [0.1, 0.2, 0.5, 0.25], 1240, 1754)).toBe(true);
    expect(hasInkIn([stroke], [0.6, 0.6, 0.3, 0.2], 1240, 1754)).toBe(false);
    expect(strokesIn([stroke], { sx: 0, sy: 0, sw: 100, sh: 100 })).toHaveLength(0);
    expect(strokePath(stroke)).toMatch(/^M .* Z$/);
  });
});

describe("questionLabel", () => {
  it("names Paper 2 questions so they don't clash with Paper 1", () => {
    expect(questionLabel("17a")).toBe("Question 17a");
    expect(questionLabel("P2-5")).toBe("Paper 2 · Question 5");
    expect(questionLabel("P2-13b")).toBe("Paper 2 · Question 13b");
  });
});
