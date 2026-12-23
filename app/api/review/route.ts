import { fail, guard, isFailure, ok, SERVER_FAULT } from "@/lib/api/guard";
import { sgDay } from "@/lib/game/streak";
import { toPublicQuestion } from "@/lib/quiz/schema";
import { REVIEW_SIZE } from "@/lib/review/schedule";
import { dueItems } from "@/lib/review/store";

/** The questions due for a second catch today, without their answers. */
export async function POST(): Promise<Response> {
  const g = await guard(false);
  if (isFailure(g)) return g;
  try {
    const items = await dueItems(g.admin, g.user.id, sgDay(new Date()), REVIEW_SIZE);
    return ok({ items: items.map(({ row, question }) => ({ question: toPublicQuestion(question), subject: row.subject, topic: row.topic })) });
  } catch (e) {
    console.error("load review failed", e instanceof Error ? e.message : e);
    return fail("server", SERVER_FAULT, 500);
  }
}
