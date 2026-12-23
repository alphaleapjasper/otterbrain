import "server-only";
import { isConfigured } from "@/lib/env";
import { sgDay } from "@/lib/game/streak";
import { rankTopics, type TopicRow, type TopicStat } from "@/lib/progress";
import { createAdminClient, createUserClient, getUser } from "@/lib/supabase/server";

export interface Plan {
  /** Missed questions ready for another go today. */
  due: number;
  /** The next day any will be ready, when none are due now. */
  nextDue: string | null;
  /** The topic that most needs practice, once there are enough answers to tell. */
  weak: Pick<TopicStat, "subject" | "topic" | "topicName" | "accuracy"> | null;
}

export const EMPTY_PLAN: Plan = { due: 0, nextDue: null, weak: null };

export async function loadTopics(): Promise<TopicRow[]> {
  const supabase = await createUserClient();
  const { data, error } = await supabase.from("topic_progress").select("subject, topic, answered, correct, last_practised");
  if (error) console.error("load topics failed", error.message);
  return (data ?? []).map((r) => ({
    subject: r.subject as string,
    topic: r.topic as string,
    answered: r.answered as number,
    correct: r.correct as number,
    lastPractised: r.last_practised as string,
  }));
}

/** What a student could usefully do next, from their own answers. */
export async function loadPlan(): Promise<Plan> {
  if (!isConfigured()) return EMPTY_PLAN;
  const user = await getUser();
  if (!user) return EMPTY_PLAN;
  const today = sgDay(new Date());
  const [topics, items] = await Promise.all([
    loadTopics(),
    createAdminClient().from("review_items").select("due_on").eq("user_id", user.id).is("caught_at", null).order("due_on", { ascending: true }).limit(200),
  ]);
  if (items.error) console.error("load due reviews failed", items.error.message);
  const days = (items.data ?? []).map((r) => String(r.due_on));
  const weak = rankTopics(topics).find((t) => t.needsWork);
  return {
    due: days.filter((d) => d <= today).length,
    nextDue: days.find((d) => d > today) ?? null,
    weak: weak ? { subject: weak.subject, topic: weak.topic, topicName: weak.topicName, accuracy: weak.accuracy } : null,
  };
}
