import { z } from "zod/v4";
import { shortAnswerMatches } from "./mark";
import type { Question } from "./schema";

/**
 * A second opinion on the answer key. The model solves each question again without seeing
 * the key; only questions where both answers agree go into the shared bank.
 */
export const solvedSchema = z.object({
  answers: z.array(
    z.object({
      id: z.string(),
      /** MCQ: option number from 1. Short answer: the answer without its unit. */
      answer: z.string(),
      /** False when the question is ambiguous, impossible or has no right option. */
      sound: z.boolean(),
    }),
  ),
});
export type Solved = z.infer<typeof solvedSchema>;

export function verifyPrompt(subjectName: string, questions: readonly Question[]): string {
  const list = questions
    .map((q) => {
      const opts = q.kind === "mcq" ? `\n${q.options.map((o, i) => `(${i + 1}) ${o}`).join("\n")}` : q.unit ? `\nAnswer in ${q.unit}.` : "";
      return `[${q.id}] ${q.prompt}${opts}`;
    })
    .join("\n\n");
  return `Solve each Singapore Primary 6 ${subjectName} question below carefully, working it out from the start.

For multiple choice, give the option number (1, 2, 3 or 4). For the rest, give the final answer only, with no unit.
Set "sound" to false if a question is ambiguous, contradicts itself, is missing information, or has no correct option or more than one.
Use the id in square brackets.

${list}`;
}

/** The questions whose answer key the second solve agreed with. */
export function agreed(questions: readonly Question[], solved: Solved): Question[] {
  const byId = new Map(solved.answers.map((a) => [a.id.replace(/[[\]]/g, ""), a]));
  return questions.filter((q) => {
    const s = byId.get(q.id);
    if (!s?.sound) return false;
    if (q.kind === "mcq") return Number(s.answer.replace(/[^\d]/g, "")) === q.answerIndex + 1;
    return shortAnswerMatches(s.answer.replace(/^\$|\$$/g, ""), q.answers, q.unit);
  });
}
