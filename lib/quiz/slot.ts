import { z } from "zod";
import { DIFFICULTIES, GRADES, findSubject, findTopic } from "@/lib/syllabus";
import type { Slot } from "./bank";

export const slotSchema = z.object({
  subject: z.string().max(40),
  topic: z.string().max(60),
  difficulty: z.enum(DIFFICULTIES),
  grade: z.enum(GRADES).default("P6"),
});

export function findSlot(input: z.infer<typeof slotSchema>): Slot | null {
  const subject = findSubject(input.subject);
  const topic = findTopic(input.subject, input.topic);
  return subject && topic ? { subject, topic, difficulty: input.difficulty, grade: input.grade } : null;
}
