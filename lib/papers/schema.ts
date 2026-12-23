import { z } from "zod";

/** Primary levels the paper library covers. */
export const LEVELS = [1, 2, 3, 4, 5, 6] as const;
export const EXAMS = ["SA1", "SA2", "Prelim", "PSLE"] as const;
export const PAPER_SUBJECTS = ["maths", "science", "english"] as const;

export type Exam = (typeof EXAMS)[number];
export type PaperSubject = (typeof PAPER_SUBJECTS)[number];

const box = z
  .tuple([z.number().min(0).max(1), z.number().min(0).max(1), z.number().gt(0).max(1), z.number().gt(0).max(1)])
  .refine(([x, y, w, h]) => x + w <= 1.0001 && y + h <= 1.0001, "Box must sit inside the page");

export const questionKeySchema = z.object({
  /** Printed number, e.g. "16" or "17a". */
  n: z.string().min(1).max(8),
  /** Zero-based page index. */
  page: z.number().int().min(0),
  /** Normalised [x, y, width, height] of the question on its page. */
  box,
  kind: z.enum(["mcq", "short", "open"]),
  marks: z.number().int().min(1).max(10),
  options: z.number().int().min(2).max(5).optional(),
  /** MCQ: the option number ("1"–"4"). Short/open: the model answer. Alternatives separated by "|". */
  answer: z.string().min(1).max(400),
  /** Model working, used for method marks and explanations. */
  working: z.string().max(2000).optional(),
  topic: z.string().max(60).optional(),
});

export const pageSchema = z.object({
  src: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const sectionSchema = z.object({ title: z.string().min(1).max(80), from: z.string(), to: z.string() });

export const paperMetaSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,80}$/),
  school: z.string().min(1).max(80),
  exam: z.enum(EXAMS),
  year: z.number().int().min(2000).max(2100),
  level: z.number().int().min(1).max(6),
  subject: z.enum(PAPER_SUBJECTS),
  minutes: z.number().int().positive().max(300),
  totalMarks: z.number().int().positive().max(200),
  /** Catalogue entries without content yet show as "Coming soon". */
  available: z.boolean().default(true),
  sample: z.boolean().default(false),
});

export const manifestSchema = paperMetaSchema
  .extend({
    pages: z.array(pageSchema).min(1).max(80),
    sections: z.array(sectionSchema).default([]),
    questions: z.array(questionKeySchema).min(1).max(120),
  })
  .superRefine((m, ctx) => {
    const seen = new Set<string>();
    let total = 0;
    m.questions.forEach((q, i) => {
      if (seen.has(q.n)) ctx.addIssue({ code: "custom", path: ["questions", i, "n"], message: `Duplicate question ${q.n}` });
      seen.add(q.n);
      if (q.page >= m.pages.length) ctx.addIssue({ code: "custom", path: ["questions", i, "page"], message: "Page out of range" });
      if (q.kind === "mcq" && !/^[1-5]$/.test(q.answer)) {
        ctx.addIssue({ code: "custom", path: ["questions", i, "answer"], message: "MCQ answer must be an option number" });
      }
      total += q.marks;
    });
    if (total !== m.totalMarks) {
      ctx.addIssue({ code: "custom", path: ["totalMarks"], message: `Questions add up to ${total}, not ${m.totalMarks}` });
    }
  });

export const catalogSchema = z.array(paperMetaSchema);

export type PaperMeta = z.infer<typeof paperMetaSchema>;
export type Manifest = z.infer<typeof manifestSchema>;
export type QuestionKey = z.infer<typeof questionKeySchema>;

/** What the browser may see before marking: no answers or working. */
export interface PublicQuestion {
  n: string;
  page: number;
  box: [number, number, number, number];
  kind: QuestionKey["kind"];
  marks: number;
  options?: number;
}

export interface PublicPaper extends PaperMeta {
  pages: { src: string; width: number; height: number }[];
  sections: { title: string; from: string; to: string }[];
  questions: PublicQuestion[];
}

export function toPublicPaper(m: Manifest, pageUrl: (index: number) => string): PublicPaper {
  return {
    id: m.id,
    school: m.school,
    exam: m.exam,
    year: m.year,
    level: m.level,
    subject: m.subject,
    minutes: m.minutes,
    totalMarks: m.totalMarks,
    available: m.available,
    sample: m.sample,
    pages: m.pages.map((p, i) => ({ src: pageUrl(i), width: p.width, height: p.height })),
    sections: m.sections,
    questions: m.questions.map(({ n, page, box, kind, marks, options }) => ({
      n,
      page,
      box: [...box] as [number, number, number, number],
      kind,
      marks,
      ...(options ? { options } : {}),
    })),
  };
}

/** "17a" → "Question 17a"; "P2-5" (Paper 2, where numbering restarts) → "Paper 2 · Question 5". */
export function questionLabel(n: string): string {
  const m = /^P(\d)-(.+)$/.exec(n);
  return m ? `Paper ${m[1]} · Question ${m[2]}` : `Question ${n}`;
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
