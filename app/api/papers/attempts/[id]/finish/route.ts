import { z } from "zod";
import { fail, guard, isFailure, ok } from "@/lib/api/guard";
import { isConfigured } from "@/lib/env";
import { catalog } from "@/lib/papers/catalog";
import { DEMO_ATTEMPT } from "@/lib/papers/limits";
import { scorePaper } from "@/lib/papers/marking";

const bodySchema = z.object({
  paperId: z.string().regex(/^[a-z0-9-]{3,80}$/),
  seconds: z.number().int().min(0).max(86_400),
});

/** Adds up the stored marks and closes the attempt. The score comes from the server's own marks. */
export async function POST(req: Request, ctx: RouteContext<"/api/papers/attempts/[id]/finish">): Promise<Response> {
  const { id } = await ctx.params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "That paper couldn't be sent.", 400);
  const manifest = await catalog.manifest(parsed.data.paperId);
  if (!manifest) return fail("not_found", "That paper isn't in the library.", 404);

  if (!isConfigured()) {
    if (id !== DEMO_ATTEMPT) return fail("not_found", "That attempt doesn't exist.", 404);
    return ok({ score: null });
  }

  const g = await guard(false);
  if (isFailure(g)) return g;
  const { data: attempt } = await g.admin
    .from("paper_attempts")
    .select("id, paper_id, finished_at")
    .eq("id", id)
    .eq("user_id", g.user.id)
    .maybeSingle();
  if (!attempt || attempt.paper_id !== manifest.id) return fail("not_found", "That attempt doesn't exist.", 404);

  const { data: marks } = await g.admin.from("paper_marks").select("q, marks_awarded").eq("attempt_id", id);
  const score = scorePaper(
    manifest.questions,
    manifest.sections,
    (marks ?? []).map((m) => ({ n: String(m.q), marksAwarded: Number(m.marks_awarded) })),
  );
  if (!attempt.finished_at) {
    const { error } = await g.admin
      .from("paper_attempts")
      .update({
        finished_at: new Date().toISOString(),
        awarded: score.awarded,
        total: score.total,
        percent: score.percent,
        seconds: parsed.data.seconds,
      })
      .eq("id", id);
    if (error) {
      console.error("finish paper failed", error.message);
      return fail("server", "Something went wrong on our side. Try again in a moment.", 500);
    }
  }
  return ok({ score });
}
