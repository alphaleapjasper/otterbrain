import { z } from "zod/v4";
import { questionSchema, type Question } from "./schema";

/**
 * Loose shape for structured output (no refinements, which JSON Schema
 * structured outputs can't express). Results are re-checked with the strict schema.
 */
export const generatedQuizSchema = z.object({
  questions: z.array(
    z.object({
      kind: z.enum(["mcq", "short"]),
      id: z.string(),
      prompt: z.string(),
      options: z.array(z.string()).optional(),
      answerIndex: z.number().int().optional(),
      answers: z.array(z.string()).optional(),
      unit: z.string().optional(),
      explanation: z.string(),
      hint: z.string().optional(),
    }),
  ),
});
export type GeneratedQuiz = z.infer<typeof generatedQuizSchema>;

/** Keeps only well-formed questions, de-duplicates prompts, and gives stable ids. */
export function finaliseQuestions(raw: GeneratedQuiz, max: number): Question[] {
  const seen = new Set<string>();
  const out: Question[] = [];
  for (const q of raw.questions) {
    const hint = q.hint?.trim() && q.hint.trim().length <= 300 ? { hint: q.hint.trim() } : {};
    const candidate =
      q.kind === "mcq"
        ? { kind: "mcq", id: "", prompt: q.prompt, options: q.options ?? [], answerIndex: q.answerIndex ?? -1, explanation: q.explanation, ...hint }
        : {
            kind: "short",
            id: "",
            prompt: q.prompt,
            answers: q.answers ?? [],
            ...(q.unit?.trim() ? { unit: q.unit.trim() } : {}),
            explanation: q.explanation,
            ...hint,
          };
    const key = q.prompt.trim().toLowerCase();
    if (seen.has(key)) continue;
    const parsed = questionSchema.safeParse({ ...candidate, id: `q${out.length + 1}` });
    if (!parsed.success) continue;
    if (parsed.data.kind === "mcq" && new Set(parsed.data.options).size !== parsed.data.options.length) continue;
    seen.add(key);
    out.push(parsed.data);
    if (out.length === max) break;
  }
  return out;
}
