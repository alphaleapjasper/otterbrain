import { after } from "next/server";
import { fail, guard, isFailure, ok, spendAiRequest } from "@/lib/api/guard";
import { refill, unseenCount } from "@/lib/quiz/bank";
import { findSlot, slotSchema } from "@/lib/quiz/slot";

export const maxDuration = 120;

const ENOUGH = 6;

/** Gets the next lesson's questions ready while the student is still looking at the map. */
export async function POST(req: Request): Promise<Response> {
  const parsed = slotSchema.safeParse(await req.json().catch(() => null));
  const slot = parsed.success ? findSlot(parsed.data) : null;
  if (!slot) return fail("bad_request", "That topic isn't in the syllabus list.", 400);
  const g = await guard(false);
  if (isFailure(g)) return g;
  if ((await unseenCount(g.admin, g.user.id, slot)) >= ENOUGH) return ok({ ready: true });
  // Writing questions costs an AI request, so it comes out of the same daily allowance.
  const refused = await spendAiRequest(g);
  if (refused) return refused;
  after(() => refill(g.admin, slot));
  return ok({ ready: false });
}
