import { z } from "zod";

const mcq = z.object({
  kind: z.literal("mcq"),
  id: z.string().min(1),
  prompt: z.string().min(1),
  options: z.array(z.string().min(1)).min(3).max(5),
  answerIndex: z.number().int().min(0),
  explanation: z.string().min(1),
  /** One nudge towards the method. Safe to show before answering. */
  hint: z.string().min(1).max(300).optional(),
});

const short = z.object({
  kind: z.literal("short"),
  id: z.string().min(1),
  prompt: z.string().min(1),
  /** Accepted answers; the first is shown as the model answer. */
  answers: z.array(z.string().min(1)).min(1),
  unit: z.string().optional(),
  explanation: z.string().min(1),
  hint: z.string().min(1).max(300).optional(),
});

export const questionSchema = z
  .discriminatedUnion("kind", [mcq, short])
  .refine((q) => q.kind !== "mcq" || q.answerIndex < q.options.length, {
    message: "answerIndex out of range",
  });

export const quizSchema = z.object({
  subject: z.string(),
  topic: z.string(),
  questions: z.array(questionSchema).min(1).max(20),
});

export type Question = z.infer<typeof questionSchema>;
export type McqQuestion = z.infer<typeof mcq>;
export type ShortQuestion = z.infer<typeof short>;
export type Quiz = z.infer<typeof quizSchema>;

/** What the client may see before answering: no answers, no explanations. */
export type PublicQuestion =
  | Omit<McqQuestion, "answerIndex" | "explanation">
  | Omit<ShortQuestion, "answers" | "explanation">;

export function toPublicQuestion(q: Question): PublicQuestion {
  const hint = q.hint ? { hint: q.hint } : {};
  if (q.kind === "mcq") {
    return { kind: q.kind, id: q.id, prompt: q.prompt, options: q.options, ...hint };
  }
  return { kind: q.kind, id: q.id, prompt: q.prompt, ...(q.unit ? { unit: q.unit } : {}), ...hint };
}

export const responseSchema = z.union([
  z.object({ kind: z.literal("mcq"), choice: z.number().int().min(0) }),
  z.object({ kind: z.literal("short"), text: z.string().max(200) }),
]);
export type Response = z.infer<typeof responseSchema>;
