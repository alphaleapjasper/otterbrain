import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { generateJson } from "@/lib/ai/client";
import { quizPrompt } from "@/lib/ai/prompts";
import type { Difficulty, Grade, Subject, Topic } from "@/lib/syllabus";
import { fingerprint } from "./fingerprint";
import { finaliseQuestions, generatedQuizSchema } from "./generation";
import { questionSchema, type Question } from "./schema";
import { agreed, solvedSchema, verifyPrompt } from "./verify";

/**
 * The shared question bank. Lessons start straight away from checked questions the student
 * hasn't had; when stock runs low, more are written and double-checked after the response is sent.
 */
export interface Slot {
  subject: Subject;
  topic: Topic;
  difficulty: Difficulty;
  grade: Grade;
}

const BATCH = 12;
/** Refill when a student has fewer than this many unseen questions left. */
export const LOW_STOCK = 10;

const drawnSchema = z.array(z.object({ id: z.uuid(), question: z.unknown() }));

/** Gives each question a fresh id within its set. */
const renumber = (questions: readonly Question[]): Question[] => questions.map((q, i) => ({ ...q, id: `q${i + 1}` }));

/** `count` checked questions this student hasn't seen, or null when the bank is short. */
export async function drawFromBank(admin: SupabaseClient, userId: string, slot: Slot, count: number): Promise<Question[] | null> {
  const { data, error } = await admin.rpc("draw_bank_questions", {
    p_user: userId,
    p_grade: slot.grade,
    p_subject: slot.subject.id,
    p_topic: slot.topic.id,
    p_difficulty: slot.difficulty,
    p_limit: count,
  });
  if (error) {
    console.error("draw from bank failed", error.message);
    return null;
  }
  const rows = drawnSchema.safeParse(data ?? []);
  if (!rows.success) return null;
  const questions = rows.data.flatMap((r) => {
    const q = questionSchema.safeParse(r.question);
    return q.success ? [q.data] : [];
  });
  return questions.length >= count ? renumber(questions) : null;
}

export async function unseenCount(admin: SupabaseClient, userId: string, slot: Slot): Promise<number> {
  const { data, error } = await admin.rpc("count_unseen_questions", {
    p_user: userId,
    p_grade: slot.grade,
    p_subject: slot.subject.id,
    p_topic: slot.topic.id,
    p_difficulty: slot.difficulty,
  });
  if (error) console.error("count bank failed", error.message);
  return typeof data === "number" ? data : 0;
}

export async function writeQuestions(slot: Slot, count: number, signal?: AbortSignal): Promise<Question[]> {
  const generated = await generateJson({
    schema: generatedQuizSchema,
    maxTokens: 9000,
    messages: [{ role: "user", content: quizPrompt(slot.subject, slot.topic, slot.difficulty, count + 2, slot.grade) }],
    signal,
  });
  return finaliseQuestions(generated, count);
}

/** Has the questions solved a second time and keeps those where both answers match. */
export async function checkQuestions(slot: Slot, questions: readonly Question[]): Promise<Question[]> {
  if (questions.length === 0) return [];
  const solved = await generateJson({
    schema: solvedSchema,
    maxTokens: 9000,
    messages: [{ role: "user", content: verifyPrompt(slot.subject.name, questions) }],
  });
  return agreed(questions, solved);
}

/** Adds checked questions to the bank. `seenBy` marks them as already used by that student. */
export async function stockBank(admin: SupabaseClient, slot: Slot, questions: readonly Question[], seenBy?: string): Promise<number> {
  if (questions.length === 0) return 0;
  const rows = questions.map((q) => ({
    grade: slot.grade,
    subject: slot.subject.id,
    topic: slot.topic.id,
    difficulty: slot.difficulty,
    question: q,
    fingerprint: fingerprint(slot.subject.id, slot.topic.id, q.prompt),
    verified: true,
  }));
  const { data, error } = await admin.from("question_bank").upsert(rows, { onConflict: "fingerprint", ignoreDuplicates: true }).select("id");
  if (error) {
    console.error("stock bank failed", error.message);
    return 0;
  }
  const ids = (data ?? []).map((r) => r.id as string);
  if (seenBy && ids.length) {
    const { error: seenError } = await admin.from("question_seen").upsert(ids.map((id) => ({ user_id: seenBy, question_id: id })), { ignoreDuplicates: true });
    if (seenError) console.error("mark seen failed", seenError.message);
  }
  return ids.length;
}

/** Writes and checks one more batch, unless someone else is already doing it. Never throws. */
export async function refill(admin: SupabaseClient, slot: Slot): Promise<number> {
  try {
    const { data: claimed } = await admin.rpc("claim_bank_refill", { p_grade: slot.grade, p_subject: slot.subject.id, p_topic: slot.topic.id, p_difficulty: slot.difficulty });
    if (claimed !== true) return 0;
    return await stockBank(admin, slot, await checkQuestions(slot, await writeQuestions(slot, BATCH)));
  } catch (e) {
    console.error("bank refill failed", e instanceof Error ? e.message : e);
    return 0;
  }
}
