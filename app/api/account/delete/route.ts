import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { fail, guard, isFailure, ok } from "@/lib/api/guard";
import { billingEnabled } from "@/lib/billing/plan";
import { cancelAll } from "@/lib/billing/stripe";
import { createUserClient } from "@/lib/supabase/server";

const bodySchema = z.object({ email: z.string().max(320) });
const FAILED = "We couldn't delete the account. Please try again.";

/** Photos live at <user>/<chat>/<file>, so they are listed one folder at a time. */
async function removePhotos(admin: SupabaseClient, userId: string): Promise<void> {
  const bucket = admin.storage.from("homework");
  const { data: chats, error } = await bucket.list(userId, { limit: 1000 });
  if (error) throw new Error(error.message);
  for (const chat of chats ?? []) {
    const { data: files, error: listError } = await bucket.list(`${userId}/${chat.name}`, { limit: 1000 });
    if (listError) throw new Error(listError.message);
    const paths = (files ?? []).map((f) => `${userId}/${chat.name}/${f.name}`);
    if (paths.length) {
      const { error: removeError } = await bucket.remove(paths);
      if (removeError) throw new Error(removeError.message);
    }
  }
}

/** Deletes the account and everything in it. The account's email has to be typed to confirm. */
export async function POST(req: Request): Promise<Response> {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "Type the account's email to confirm.", 400);
  const g = await guard(false);
  if (isFailure(g)) return g;
  if (!g.user.email || parsed.data.email.trim().toLowerCase() !== g.user.email.toLowerCase()) {
    return fail("bad_request", "That doesn't match this account's email.", 400);
  }
  if (billingEnabled()) {
    try {
      await cancelAll(g.admin, g.user.id);
    } catch (e) {
      console.error("cancel subscription failed", e instanceof Error ? e.message : e);
      return fail("server", "We couldn't cancel the plan, so the account wasn't deleted. Please try again.", 502);
    }
  }
  try {
    await removePhotos(g.admin, g.user.id);
  } catch (e) {
    console.error("delete photos failed", e instanceof Error ? e.message : e);
    return fail("server", FAILED, 500);
  }
  // Every table points at the user with "on delete cascade", so this removes the rest.
  const { error } = await g.admin.auth.admin.deleteUser(g.user.id);
  if (error) {
    console.error("delete user failed", error.message);
    return fail("server", "Photos were removed, but the account couldn't be deleted. Please try again.", 500);
  }
  await (await createUserClient()).auth.signOut({ scope: "local" });
  return ok({ deleted: true });
}
