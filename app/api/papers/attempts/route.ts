import { z } from "zod";
import { fail, guard, isFailure, ok } from "@/lib/api/guard";
import { isConfigured } from "@/lib/env";
import { catalog } from "@/lib/papers/catalog";
import { limitsFor, type Limits } from "@/lib/billing/plan";
import { DEMO_ATTEMPT } from "@/lib/papers/limits";

const bodySchema = z.object({ paperId: z.string().regex(/^[a-z0-9-]{3,80}$/) });

const limitMessage = ({ papers, paperDays }: Limits) => {
  const count = `${papers} ${papers === 1 ? "paper" : "papers"}`;
  return paperDays === 1 ? `Kaki can mark ${count} a day. Try again tomorrow.` : `Kaki can mark ${count} in ${paperDays} days on this plan. Your answers are saved for later.`;
};

/** Starts marking a handed-in paper. Each student can have a few papers marked a day. */
export async function POST(req: Request): Promise<Response> {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "That paper couldn't be sent.", 400);
  const manifest = await catalog.manifest(parsed.data.paperId);
  if (!manifest || !manifest.available) return fail("not_found", "That paper isn't in the library.", 404);

  if (!isConfigured()) return ok({ attemptId: DEMO_ATTEMPT, demo: true });

  const g = await guard(false);
  if (isFailure(g)) return g;
  const limits = await limitsFor(g.admin, g.user.id);
  const { data, error } = await g.admin.rpc("start_paper_attempt", {
    p_user: g.user.id,
    p_paper: manifest.id,
    p_limit: limits.papers,
    p_days: limits.paperDays,
  });
  if (error) {
    console.error("start_paper_attempt failed", error.message);
    return fail("server", "Something went wrong on our side. Try again in a moment.", 500);
  }
  if (!data) return fail("rate_limited", limitMessage(limits), 429);
  return ok({ attemptId: String(data), demo: false });
}
