import { after } from "next/server";
import { z } from "zod";
import { fail, guard, isFailure, ok } from "@/lib/api/guard";
import { sgDay } from "@/lib/game/streak";
import { mark, type Reply } from "@/lib/quiz/mark";
import { questionSchema, responseSchema } from "@/lib/quiz/schema";
import { rememberMiss } from "@/lib/review/store";

const bodySchema = z.object({
  quizId: z.uuid(),
  questionId: z.string().min(1).max(20),
  response: responseSchema,
});

export async function POST(req: Request): Promise<Response> {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "That answer couldn't be sent.", 400);
  const { quizId, questionId, response } = parsed.data;

  const g = await guard(false);
  if (isFailure(g)) return g;
  const { user, admin } = g;

  const { data: quiz } = await admin
    .from("quizzes")
    .select("id, total, subject, topic")
    .eq("id", quizId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!quiz) return fail("not_found", "That practice set no longer exists.", 404);

  const { data: key } = await admin.from("quiz_keys").select("questions").eq("quiz_id", quizId).single();
  const questions = z.array(questionSchema).safeParse(key?.questions);
  const question = questions.success ? questions.data.find((q) => q.id === questionId) : undefined;
  if (!question) return fail("not_found", "That question isn't in this set.", 404);

  const { data: existing } = await admin
    .from("quiz_answers")
    .select("response")
    .eq("quiz_id", quizId)
    .eq("question_id", questionId)
    .maybeSingle();
  const result = mark(question, response);
  // The first answer is the one that counts. A second go is marked for the student, not the score.
  if (existing) return ok<Reply>(result);

  const { error } = await admin.from("quiz_answers").insert({ quiz_id: quizId, question_id: questionId, user_id: user.id, response, correct: result.correct });
  if (error && error.code !== "23505") {
    console.error("save answer failed", error.message);
    return fail("server", "We couldn't check that answer. Try again.", 500);
  }
  await updateScore(admin, quizId, quiz.total as number);
  if (result.correct) return ok<Reply>(result);
  // A missed question swims back for another go tomorrow.
  after(() => rememberMiss(admin, user.id, String(quiz.subject), String(quiz.topic), question, sgDay(new Date())));
  return ok<Reply>({ correct: false, again: true });
}

async function updateScore(admin: import("@supabase/supabase-js").SupabaseClient, quizId: string, total: number) {
  const { data } = await admin.from("quiz_answers").select("correct").eq("quiz_id", quizId);
  const answered = data?.length ?? 0;
  const correct = data?.filter((a) => a.correct).length ?? 0;
  await admin
    .from("quizzes")
    .update({ correct, ...(answered >= total ? { completed_at: new Date().toISOString() } : {}) })
    .eq("id", quizId);
}
