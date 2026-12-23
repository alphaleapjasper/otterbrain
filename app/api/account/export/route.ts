import { NextResponse } from "next/server";
import { fail, guard, isFailure, SERVER_FAULT } from "@/lib/api/guard";

const TABLES = {
  profile: { table: "profiles", key: "id", columns: "tutor_language, created_at" },
  progress: { table: "game_states", key: "user_id", columns: "state, updated_at" },
  chats: { table: "chats", key: "user_id", columns: "id, title, created_at, updated_at" },
  messages: { table: "chat_messages", key: "user_id", columns: "chat_id, role, text, created_at" },
  practice: { table: "quizzes", key: "user_id", columns: "subject, topic, difficulty, correct, total, created_at, completed_at" },
  answers: { table: "quiz_answers", key: "user_id", columns: "quiz_id, question_id, response, correct, created_at" },
  review: { table: "review_items", key: "user_id", columns: "subject, topic, box, due_on, misses, caught_at" },
  plan: { table: "subscriptions", key: "user_id", columns: "status, renews_at, cancelling" },
  papers: { table: "paper_attempts", key: "user_id", columns: "paper_id, started_at, finished_at, awarded, total, percent, seconds" },
} as const;

/** Everything stored about this account, as one JSON file. */
export async function GET(): Promise<Response> {
  const g = await guard(false);
  if (isFailure(g)) return g;
  const entries = await Promise.all(
    Object.entries(TABLES).map(async ([name, t]) => {
      const { data, error } = await g.admin.from(t.table).select(t.columns).eq(t.key, g.user.id);
      if (error) throw new Error(`${name}: ${error.message}`);
      return [name, data ?? []] as const;
    }),
  ).catch((e: unknown) => {
    console.error("export failed", e instanceof Error ? e.message : e);
    return null;
  });
  if (!entries) return fail("server", SERVER_FAULT, 500);
  return NextResponse.json(
    { exportedAt: new Date().toISOString(), email: g.user.email, ...Object.fromEntries(entries) },
    { headers: { "Content-Disposition": 'attachment; filename="otterbrain-data.json"', "Cache-Control": "no-store" } },
  );
}
