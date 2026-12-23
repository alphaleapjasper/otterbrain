/** Turns a week of answers into something a parent can read in a minute. */
import { addDays } from "@/lib/game/streak";
import type { TopicStat } from "@/lib/progress";

export interface DayRow {
  day: string;
  answered: number;
  correct: number;
}

export interface WeekSummary {
  /** Seven days ending today, oldest first. */
  days: readonly DayRow[];
  /** Days with practice or a marked paper. */
  activeDays: number;
  papers: number;
  answered: number;
  correct: number;
  accuracy: number | null;
  /** Questions compared with the seven days before. */
  change: number;
}

export function weekSummary(rows: readonly DayRow[], today: string, paperDays: readonly string[] = []): WeekSummary {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const span = (from: number) => Array.from({ length: 7 }, (_, i) => addDays(today, from + i)).map((day) => byDay.get(day) ?? { day, answered: 0, correct: 0 });
  const days = span(-6);
  const before = span(-13);
  const sum = (list: readonly DayRow[], key: "answered" | "correct") => list.reduce((n, d) => n + d[key], 0);
  const papers = paperDays.filter((d) => d >= days[0].day && d <= today);
  const answered = sum(days, "answered");
  const correct = sum(days, "correct");
  return {
    days,
    activeDays: days.filter((d) => d.answered > 0 || papers.includes(d.day)).length,
    papers: papers.length,
    answered,
    correct,
    accuracy: answered ? correct / answered : null,
    change: answered - sum(before, "answered"),
  };
}

const count = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;

/** For example "72 questions and 2 papers over 4 days". */
export function weekHeadline(w: WeekSummary): string {
  const done = [...(w.answered ? [count(w.answered, "question")] : []), ...(w.papers ? [count(w.papers, "paper")] : [])];
  return done.length ? `${done.join(" and ")} over ${count(w.activeDays, "day")}` : "No practice this week";
}

export type Mastery = "new" | "shaky" | "growing" | "strong";
const STRONG = 0.85;
const GROWING = 0.7;
const ENOUGH = 5;

/** How sure we can be about a topic. Too few answers always reads as new. */
export function masteryOf(stat: Pick<TopicStat, "answered" | "accuracy"> | undefined): Mastery {
  if (!stat || stat.answered < ENOUGH) return "new";
  if (stat.accuracy >= STRONG) return "strong";
  return stat.accuracy >= GROWING ? "growing" : "shaky";
}

export interface Suggestion {
  title: string;
  why: string;
  href: string;
}

/** Up to three concrete things to do next week, most useful first. */
export function suggestions(input: { topics: readonly TopicStat[]; due: number; papers: number; activeDays: number }): Suggestion[] {
  const out: Suggestion[] = [];
  if (input.due > 0) out.push({ title: `Catch the ${input.due} ${input.due === 1 ? "question" : "questions"} that got away`, why: "Going back to a missed question after a day or more is what makes it stick.", href: "/review" });
  const weak = input.topics.find((t) => t.needsWork);
  if (weak) out.push({ title: `Do two short sets on ${weak.topicName.toLowerCase()}`, why: `${weak.correct} of ${weak.answered} right so far, the lowest of the topics tried.`, href: `/practice/run?subject=${weak.subject}&topic=${weak.topic}&difficulty=foundation` });
  if (input.papers === 0) out.push({ title: "Try one full paper", why: "It shows how the topics hold up together and against the clock.", href: "/papers" });
  if (input.activeDays < 4) out.push({ title: "Aim for four short days", why: "Ten minutes on four days beats forty on one.", href: "/learn" });
  if (out.length === 0) out.push({ title: "Move up a level", why: "The basics are holding. Challenging sets are the next stretch.", href: "/practice" });
  return out.slice(0, 3);
}
