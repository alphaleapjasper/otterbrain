import { after } from "next/server";
import { z } from "zod";
import { fail, guard, isFailure, ok, SERVER_FAULT, spendAiRequest } from "@/lib/api/guard";
import { checkQuestions, drawFromBank, LOW_STOCK, refill, stockBank, unseenCount, writeQuestions, type Slot } from "@/lib/quiz/bank";
import { toPublicQuestion, type Question } from "@/lib/quiz/schema";
import { findSlot, slotSchema } from "@/lib/quiz/slot";
import type { SupabaseClient } from "@supabase/supabase-js";

export const maxDuration = 120;

const DEFAULT_COUNT = 8;
const MIN_USABLE = 5;
const WRITE_FAILED = "We couldn't write your questions just now. Try again.";

const bodySchema = slotSchema.extend({ count: z.number().int().min(MIN_USABLE).max(10).default(DEFAULT_COUNT) });

/** Starts a set: straight from the checked bank when it has stock, otherwise written on the spot. */
export async function POST(req: Request): Promise<Response> {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", "Pick a subject, topic and difficulty.", 400);
  const { count } = parsed.data;
  const slot = findSlot(parsed.data);
  if (!slot) return fail("bad_request", "That topic isn't in the syllabus list.", 400);

  const g = await guard(false);
  if (isFailure(g)) return g;
  const { user, admin } = g;

  const banked = await drawFromBank(admin, user.id, slot, count);
  let questions: Question[];
  if (banked) {
    questions = banked;
    // Top the bank up once this set is on its way.
    after(async () => {
      if ((await unseenCount(admin, user.id, slot)) < LOW_STOCK) await refill(admin, slot);
    });
  } else {
    const refused = await spendAiRequest(g);
    if (refused) return refused;
    try {
      questions = await writeQuestions(slot, count, req.signal);
    } catch (e) {
      console.error("quiz generation failed", e instanceof Error ? e.message : e);
      return fail("server", WRITE_FAILED, 502);
    }
    if (questions.length < Math.min(MIN_USABLE, count)) {
      console.error("quiz generation produced too few valid questions", questions.length);
      return fail("server", WRITE_FAILED, 502);
    }
    after(() => keepAndRefill(admin, user.id, slot, questions));
  }

  return saveSet(admin, user.id, slot, questions);
}

/** Checks the set just written, keeps the good ones for other students, then stocks more. */
async function keepAndRefill(admin: SupabaseClient, userId: string, slot: Slot, questions: Question[]): Promise<void> {
  try {
    await stockBank(admin, slot, await checkQuestions(slot, questions), userId);
  } catch (e) {
    console.error("checking a new set failed", e instanceof Error ? e.message : e);
  }
  await refill(admin, slot);
}

async function saveSet(admin: SupabaseClient, userId: string, slot: Slot, questions: Question[]): Promise<Response> {
  const publicQuestions = questions.map(toPublicQuestion);
  const { data: quiz, error } = await admin
    .from("quizzes")
    .insert({ user_id: userId, subject: slot.subject.id, topic: slot.topic.id, difficulty: slot.difficulty, questions: publicQuestions, total: questions.length })
    .select("id")
    .single();
  if (error || !quiz) {
    console.error("save quiz failed", error?.message);
    return fail("server", SERVER_FAULT, 500);
  }
  const { error: keyError } = await admin.from("quiz_keys").insert({ quiz_id: quiz.id, questions });
  if (keyError) {
    console.error("save quiz key failed", keyError.message);
    await admin.from("quizzes").delete().eq("id", quiz.id);
    return fail("server", SERVER_FAULT, 500);
  }
  return ok({ quizId: quiz.id as string, title: slot.topic.name, questions: publicQuestions });
}
