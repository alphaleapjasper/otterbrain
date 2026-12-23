import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fingerprint } from "@/lib/quiz/fingerprint";
import { questionSchema, type Question } from "@/lib/quiz/schema";
import { afterAnswer, firstMiss, type ReviewState } from "./schedule";

export interface ReviewRow {
  id: string;
  subject: string;
  topic: string;
  question: unknown;
  box: number;
  misses: number;
  due_on: string;
}

const patch = (s: ReviewState) => ({
  box: s.box,
  due_on: s.dueOn,
  misses: s.misses,
  caught_at: s.caught ? new Date().toISOString() : null,
  updated_at: new Date().toISOString(),
});

/** Puts a missed question in the student's review list, or starts it over if it is already there. */
export async function rememberMiss(admin: SupabaseClient, userId: string, subject: string, topic: string, question: Question, today: string): Promise<void> {
  const print = fingerprint(subject, topic, question.prompt);
  const { data: existing } = await admin.from("review_items").select("id, box, misses").eq("user_id", userId).eq("fingerprint", print).maybeSingle();
  const { error } = existing
    ? await admin.from("review_items").update(patch(afterAnswer({ box: Number(existing.box), misses: Number(existing.misses) }, false, today))).eq("id", existing.id)
    : await admin.from("review_items").insert({ user_id: userId, subject, topic, question, fingerprint: print, ...patch(firstMiss(today)) });
  if (error && error.code !== "23505") console.error("remember miss failed", error.message);
}

export async function dueItems(admin: SupabaseClient, userId: string, today: string, limit: number): Promise<{ row: ReviewRow; question: Question }[]> {
  const { data, error } = await admin
    .from("review_items")
    .select("id, subject, topic, question, box, misses, due_on")
    .eq("user_id", userId)
    .is("caught_at", null)
    .lte("due_on", today)
    .order("due_on", { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data ?? []) as ReviewRow[]).flatMap((row) => {
    const q = questionSchema.safeParse(row.question);
    return q.success ? [{ row, question: { ...q.data, id: row.id } }] : [];
  });
}

export async function saveReviewAnswer(admin: SupabaseClient, row: Pick<ReviewRow, "id" | "box" | "misses">, correct: boolean, today: string): Promise<ReviewState> {
  const next = afterAnswer(row, correct, today);
  const { error } = await admin.from("review_items").update(patch(next)).eq("id", row.id);
  if (error) throw new Error(error.message);
  return next;
}
