import { NextResponse } from "next/server";
import { fail } from "@/lib/api/guard";
import { isConfigured } from "@/lib/env";
import { catalog } from "@/lib/papers/catalog";
import { getUser } from "@/lib/supabase/server";

/** Serves one page image of a paper. Signed-in students only once accounts are on. */
export async function GET(_req: Request, ctx: RouteContext<"/api/papers/[id]/pages/[n]">): Promise<Response> {
  const { id, n } = await ctx.params;
  const index = Number(n);
  if (!Number.isInteger(index) || index < 0) return fail("not_found", "No such page.", 404);
  if (isConfigured() && !(await getUser())) return fail("unauthenticated", "Please sign in again.", 401);

  const page = await catalog.pageFile(id, index);
  if (!page) return fail("not_found", "No such page.", 404);
  return new NextResponse(new Uint8Array(page.bytes), {
    headers: {
      "Content-Type": page.type,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
