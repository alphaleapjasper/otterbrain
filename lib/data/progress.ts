import "server-only";
import { catalog } from "@/lib/papers/catalog";
import { sgDay } from "@/lib/game/streak";
import { rankTopics, type TopicStat } from "@/lib/progress";
import type { DayRow } from "@/lib/report";
import { createUserClient } from "@/lib/supabase/server";
import { loadPlan, loadTopics } from "./plan";

export interface PaperRow {
  id: string;
  paperId: string;
  name: string;
  awarded: number;
  total: number;
  percent: number;
  day: string;
  /** Share of questions with an answer, 0 to 1. */
  tried: number;
}

export interface ProgressData {
  today: string;
  topics: TopicStat[];
  days: DayRow[];
  papers: PaperRow[];
  due: number;
}

const DAYS_KEPT = 120;
const PAPERS_KEPT = 12;

/** Everything the progress page and the parent report show, for the signed-in student only. */
export async function loadProgress(): Promise<ProgressData> {
  const supabase = await createUserClient();
  const [topics, activity, attempts, list, plan] = await Promise.all([
    loadTopics(),
    supabase.from("daily_activity").select("day, answered, correct").order("day", { ascending: false }).limit(DAYS_KEPT),
    supabase.from("paper_attempts").select("id, paper_id, awarded, total, percent, finished_at").not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(PAPERS_KEPT),
    catalog.list(),
    loadPlan(),
  ]);
  if (activity.error) console.error("load activity failed", activity.error.message);
  if (attempts.error) console.error("load papers failed", attempts.error.message);
  const ids = (attempts.data ?? []).map((r) => String(r.id));
  const marks = ids.length ? await supabase.from("paper_marks").select("attempt_id, verdict").in("attempt_id", ids).limit(2000) : { data: [], error: null };
  if (marks.error) console.error("load paper marks failed", marks.error.message);
  const tried = (id: string): number => {
    const mine = (marks.data ?? []).filter((m) => m.attempt_id === id);
    return mine.length ? mine.filter((m) => m.verdict !== "blank").length / mine.length : 1;
  };
  const meta = new Map(list.map((p) => [p.id, p]));
  return {
    today: sgDay(new Date()),
    topics: rankTopics(topics),
    days: (activity.data ?? []).map((r) => ({ day: String(r.day), answered: Number(r.answered), correct: Number(r.correct) })),
    papers: (attempts.data ?? []).flatMap((r) => {
      const p = meta.get(String(r.paper_id));
      return p ? [{ id: String(r.id), paperId: p.id, name: `${p.school} ${p.exam}`, awarded: Number(r.awarded), total: Number(r.total), percent: Number(r.percent), day: sgDay(new Date(String(r.finished_at))), tried: tried(String(r.id)) }] : [];
    }),
    due: plan.due,
  };
}
