import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { fail, ok, SERVER_FAULT } from "@/lib/api/guard";
import { isConfigured } from "@/lib/env";
import { refill } from "@/lib/quiz/bank";
import { findSlot, slotSchema } from "@/lib/quiz/slot";
import { neediest, type StockRow } from "@/lib/quiz/stock";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 300;

const PER_RUN = 3;

function allowed(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/**
 * Writes and checks questions for the topics that are lowest, or for ?grade=&subject=&topic=&difficulty=.
 * For a scheduler or scripts/stock-bank.mjs; needs CRON_SECRET, and is hidden without it.
 */
export async function GET(req: Request): Promise<Response> {
  // Without this the "not found" answer is prerendered at build time and served forever.
  await connection();
  if (!allowed(req) || !isConfigured()) return fail("not_found", "Not found.", 404);
  const admin = createAdminClient();
  const asked = slotSchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  const one = asked.success ? findSlot(asked.data) : null;
  let slots = one ? [one] : [];
  if (!one) {
    const { data, error } = await admin.from("bank_stock").select("grade, subject, topic, difficulty, stock");
    if (error) {
      console.error("read bank stock failed", error.message);
      return fail("server", SERVER_FAULT, 500);
    }
    slots = neediest((data ?? []) as StockRow[], PER_RUN);
  }
  const added = await Promise.all(slots.map(async (s) => ({ topic: `${s.grade}/${s.subject.id}/${s.topic.id}/${s.difficulty}`, added: await refill(admin, s) })));
  return ok({ added });
}
