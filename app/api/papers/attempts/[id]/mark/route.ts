import { z } from "zod";
import { fail, guard, isFailure, ok } from "@/lib/api/guard";
import { isConfigured } from "@/lib/env";
import { markWithAi } from "@/lib/papers/ai-mark";
import { catalog } from "@/lib/papers/catalog";
import { DEMO_ATTEMPT, isJpegBase64 } from "@/lib/papers/limits";
import { answerSchema, markByKey, markDemo, type MarkResult } from "@/lib/papers/marking";

const bodySchema = z.object({
  paperId: z.string().regex(/^[a-z0-9-]{3,80}$/),
  n: z.string().min(1).max(8),
  answer: answerSchema.optional(),
  /** JPEG crop of the question with the student's ink, base64. */
  image: z.string().optional(),
});

/** Marks one question of a handed-in paper against the server-side answer key. */
export async function POST(req: Request, ctx: RouteContext<"/api/papers/attempts/[id]/mark">): Promise<Response> {
  const { id } = await ctx.params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "That answer couldn't be sent.", 400);
  const { paperId, n, answer, image } = parsed.data;
  if (image !== undefined && !isJpegBase64(image)) return fail("bad_request", "That picture couldn't be read.", 400);

  const manifest = await catalog.manifest(paperId);
  const q = manifest?.questions.find((x) => x.n === n);
  if (!manifest || !q) return fail("not_found", "That question isn't in this paper.", 404);
  const hasInk = image !== undefined;

  if (!isConfigured()) {
    if (id !== DEMO_ATTEMPT) return fail("not_found", "That attempt doesn't exist.", 404);
    return ok(markDemo(q, answer, hasInk));
  }

  const g = await guard(false);
  if (isFailure(g)) return g;
  const { user, admin } = g;

  const { data: attempt } = await admin
    .from("paper_attempts")
    .select("id, paper_id, finished_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!attempt || attempt.paper_id !== paperId) return fail("not_found", "That attempt doesn't exist.", 404);
  if (attempt.finished_at) return fail("bad_request", "This paper has already been marked.", 409);

  // Each question is marked once; asking again returns the first result.
  const { data: existing } = await admin.from("paper_marks").select("result").eq("attempt_id", id).eq("q", n).maybeSingle();
  if (existing) return ok(existing.result as MarkResult);

  let result = markByKey(q, answer, hasInk);
  if (!result) {
    try {
      result = await markWithAi(manifest, q, answer, image, req.signal);
    } catch (e) {
      console.error("paper marking failed", e instanceof Error ? e.message : e);
      return fail("server", "Kaki’s marking service isn’t responding right now. Your paper is saved, so try again later.", 502);
    }
  }

  const { error } = await admin.from("paper_marks").insert({
    attempt_id: id,
    q: n,
    verdict: result.verdict,
    marks_awarded: result.marksAwarded,
    marks: result.marks,
    result,
  });
  if (error && error.code !== "23505") {
    console.error("save paper mark failed", error.message);
    return fail("server", "Something went wrong on our side. Try again in a moment.", 500);
  }
  if (error) {
    const { data: first } = await admin.from("paper_marks").select("result").eq("attempt_id", id).eq("q", n).maybeSingle();
    if (first) return ok(first.result as MarkResult);
  }
  return ok(result);
}
