import { z } from "zod";
import { fail, guard, isFailure, ok, SERVER_FAULT } from "@/lib/api/guard";
import { mergeStates } from "@/lib/game/merge";
import { gameStateSchema, readState } from "@/lib/game/state-schema";
import type { GameState } from "@/lib/game/state";

const bodySchema = z.object({
  /** This device's copy, or null when it has nothing worth keeping. */
  state: gameStateSchema.nullable(),
});
const TRIES = 4;

/** Joins this device's progress with the saved copy and returns the result. */
export async function POST(req: Request): Promise<Response> {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "That progress couldn't be read.", 400);
  const g = await guard(false);
  if (isFailure(g)) return g;
  const mine = parsed.data.state as GameState | null;

  // Two devices may save at once: `rev` makes the slower one join again with the newer copy.
  for (let i = 0; i < TRIES; i++) {
    const { data: row, error } = await g.admin.from("game_states").select("state, rev").eq("user_id", g.user.id).maybeSingle();
    if (error) {
      console.error("load progress failed", error.message);
      return fail("server", SERVER_FAULT, 500);
    }
    const saved = row ? readState(row.state) : null;
    if (!mine) return ok({ userId: g.user.id, state: saved });
    const state = saved ? mergeStates(mine, saved) : mine;
    const write = row
      ? await g.admin.from("game_states").update({ state, rev: Number(row.rev) + 1, updated_at: new Date().toISOString() }).eq("user_id", g.user.id).eq("rev", row.rev).select("rev")
      : await g.admin.from("game_states").insert({ user_id: g.user.id, state, rev: 1 }).select("rev");
    if (!write.error && (write.data?.length ?? 0) > 0) return ok({ userId: g.user.id, state });
    if (write.error && write.error.code !== "23505") {
      console.error("save progress failed", write.error.message);
      return fail("server", SERVER_FAULT, 500);
    }
  }
  return fail("server", "Your progress is being saved on another device. It will catch up in a moment.", 503);
}
