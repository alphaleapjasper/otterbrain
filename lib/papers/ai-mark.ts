import "server-only";
import { z } from "zod/v4";
import { generateJson, type ContentPart } from "../ai/client";
import { paperMarkerPrompt } from "../ai/prompts";
import { aiMarkSchema, alternatives, fromAi, type Answer, type MarkResult } from "./marking";
import { questionLabel, type Manifest, type QuestionKey } from "./schema";

/** Loose shape for structured output; re-checked with the strict schema. */
const outputSchema = z.object({
  studentAnswer: z.string(),
  verdict: z.enum(["correct", "partial", "wrong", "blank"]),
  marksAwarded: z.number(),
  explanation: z.string(),
  whyWrong: z.string(),
  tip: z.string(),
});

function describe(q: QuestionKey, answer: Answer | undefined): string {
  const typed =
    answer?.choice !== undefined
      ? `(${answer.choice})`
      : answer?.text?.trim()
        ? answer.text.trim()
        : "(nothing typed)";
  return [
    `${questionLabel(q.n)} (${q.kind === "mcq" ? `multiple choice, ${q.options ?? 4} options` : q.kind === "short" ? "short answer" : "open-ended"}), worth ${q.marks} mark${q.marks === 1 ? "" : "s"}.`,
    `Answer key: ${q.kind === "mcq" ? `option (${q.answer})` : alternatives(q.answer).join("  OR  ")}`,
    q.working ? `Model working: ${q.working}` : "",
    `Typed in text boxes on the paper: ${typed}`,
    answer?.onPaper ? "The student says their working is written on the paper." : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Asks the AI to read and mark one question from the cropped page image. */
export async function markWithAi(
  paper: Pick<Manifest, "subject" | "level">,
  q: QuestionKey,
  answer: Answer | undefined,
  imageBase64: string | undefined,
  signal?: AbortSignal,
): Promise<MarkResult> {
  const content: ContentPart[] = [
    ...(imageBase64 ? [{ type: "image" as const, base64: imageBase64 }] : []),
    { type: "text", text: describe(q, answer) },
  ];
  const output = await generateJson({
    schema: outputSchema,
    system: paperMarkerPrompt(paper.subject, paper.level),
    messages: [{ role: "user", content }],
    maxTokens: 1500,
    signal,
  });
  const parsed = aiMarkSchema.safeParse(output);
  if (!parsed.success) throw new Error("unusable mark");
  return fromAi(q, parsed.data, "ai");
}
