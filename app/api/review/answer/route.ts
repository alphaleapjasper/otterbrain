import { z } from "zod";
import { fail, guard, isFailure, ok, SERVER_FAULT } from "@/lib/api/guard";
import { sgDay } from "@/lib/game/streak";
import { mark } from "@/lib/quiz/mark";
import { questionSchema, responseSchema } from "@/lib/quiz/schema";
import { saveReviewAnswer } from "@/lib/review/store";

const bodySchema = z.object({ itemId: z.uuid(), response: responseSchema });

/** Marks one review question and sets when it comes back. */
export async function POST(req: Request): Promise<Response> {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "That answer couldn't be sent.", 400);
  const g = await guard(false);
  if (isFailure(g)) return g;
  const { data: row } = await g.admin
    .from("review_items")
    .select("id, question, box, misses, due_on")
    .eq("id", parsed.data.itemId)
    .eq("user_id", g.user.id)
    .maybeSingle();
  const question = questionSchema.safeParse(row?.question);
  if (!row || !question.success) return fail("not_found", "That question has already swum off.", 404);

  const today = sgDay(new Date());
  const result = mark(question.data, parsed.data.response);
  // Only the first answer on a due day moves the schedule, so a repeat can't push it along twice.
  if (String(row.due_on) <= today) {
    try {
      await saveReviewAnswer(g.admin, { id: String(row.id), box: Number(row.box), misses: Number(row.misses) }, result.correct, today);
    } catch (e) {
      console.error("save review failed", e instanceof Error ? e.message : e);
      return fail("server", SERVER_FAULT, 500);
    }
  }
  return ok(result);
}
