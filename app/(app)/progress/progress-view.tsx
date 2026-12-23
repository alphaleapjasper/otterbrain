"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { SUBJECT_STYLE } from "@/components/game/subject-icon";
import { PenCircle } from "@/components/papers/score-ring";
import { WeekBars } from "@/components/progress-week-bars";
import { Prop } from "@/components/ui/prop";
import { ENOUGH_FOR_BAND, alFor } from "@/lib/al";
import type { ProgressData } from "@/lib/data/progress";
import { addDays, weekKey } from "@/lib/game/streak";
import { enterFromBelow } from "@/lib/motion";
import { percent, type TopicStat } from "@/lib/progress";
import { masteryOf, weekSummary, type Mastery } from "@/lib/report";
import { SUBJECTS } from "@/lib/syllabus";

const DATE = new Intl.DateTimeFormat("en-SG", { day: "numeric", month: "short", timeZone: "UTC" });
const showDay = (day: string) => DATE.format(new Date(`${day}T00:00:00Z`));

const MASTERY: Record<Mastery, { label: string; fill: string; ink: string }> = {
  strong: { label: "Strong", fill: "var(--accent)", ink: "var(--accent-ink)" },
  growing: { label: "Growing", fill: "var(--accent-soft)", ink: "var(--accent-text)" },
  shaky: { label: "Needs work", fill: "var(--bad-soft)", ink: "var(--bad-text)" },
  new: { label: "Not enough yet", fill: "var(--raised)", ink: "var(--ink-2)" },
};

export function ProgressView({ data }: { data: ProgressData }) {
  const week = weekSummary(data.days, data.today, data.papers.map((p) => p.day));
  return (
    <main className="mx-auto w-full max-w-[1180px] px-5 pt-7 pb-16 md:px-10 md:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[40px] leading-none font-black md:text-[56px]">Progress</h1>
        <Link href="/report" className="btn-3d is-ghost h-12 px-4 text-[16px]">
          Weekly report for parents
          <ArrowRight className="size-5" strokeWidth={2.75} />
        </Link>
      </div>

      {data.days.length > 0 && (<div className="mt-7 grid gap-4 lg:grid-cols-[1fr_1.35fr]">
        <motion.section {...enterFromBelow(0)} className="panel p-6" aria-labelledby="week-h">
          <h2 id="week-h" className="text-[22px] font-extrabold">
            This week
          </h2>
          <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-1">
            <p className="font-display text-[64px] leading-[0.85] font-black tabular-nums">{week.answered}</p>
            <p className="text-[16px] leading-[22px] text-ink-2">
              {week.answered === 1 ? "question" : "questions"}
              {week.accuracy !== null && `, ${percent(week.accuracy)} right`}
              <br />
              {week.answered === 0 && week.change === 0 ? "One lesson gets the week going." : week.change === 0 ? "The same as last week." : week.change > 0 ? `${week.change} more than last week.` : `${-week.change} fewer than last week.`}
            </p>
          </div>
          {week.answered > 0 && (
            <div className="mt-5">
              <WeekBars days={week.days} className="h-32" />
            </div>
          )}
        </motion.section>
        <motion.section {...enterFromBelow(1)} className="panel overflow-hidden p-6" aria-labelledby="days-h">
          <h2 id="days-h" className="text-[22px] font-extrabold">
            Days on the river
          </h2>
          <Heatmap data={data} />
        </motion.section>
      </div>)}

      {data.papers.length > 0 && (
        <motion.section {...enterFromBelow(2)} className="mt-10" aria-labelledby="papers-h">
          <h2 id="papers-h" className="text-[28px] font-extrabold">
            Papers
          </h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {data.papers.slice(0, 6).map((p) => (
              <li key={p.id}>
                <Link href={`/papers/results?paper=${p.paperId}&attempt=${p.id}`} className="panel flex items-center gap-4 p-4 pr-5 transition-transform hover:-translate-y-0.5">
                <PenCircle className="h-16 w-20 shrink-0 text-[24px]">{p.percent}</PenCircle>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[18px] leading-tight font-bold">{p.name}</span>
                  <span className="mt-0.5 block text-[15px] text-ink-2 tabular-nums">
                    {p.awarded}/{p.total} on {showDay(p.day)}
                  </span>
                </span>
                  {p.tried >= ENOUGH_FOR_BAND ? <span className="font-display text-[22px] font-black">AL{alFor(p.percent)}</span> : <span className="text-[15px] font-semibold text-ink-2">Mostly blank</span>}
                </Link>
              </li>
            ))}
          </ul>
        </motion.section>
      )}

      {data.topics.length === 0 ? (
        <motion.section {...enterFromBelow(3)} className="panel mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 p-6">
          <Prop name="map" className="size-20" />
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="text-[24px] leading-tight font-extrabold">Topics fill in as you swim</h2>
            <p className="mt-1 text-[17px] text-ink-2">Five answers in a topic is enough to show how it’s going.</p>
          </div>
          <Link href="/learn" className="btn-3d h-13 px-6 text-[17px]">
            Go to the river
          </Link>
        </motion.section>
      ) : (
      <motion.section {...enterFromBelow(3)} className="mt-10" aria-labelledby="topics-h">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="topics-h" className="text-[28px] font-extrabold">
            Topics
          </h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-ink-2" aria-label="Key">
            {(["strong", "growing", "shaky", "new"] as const).map((m) => (
              <li key={m} className="flex items-center gap-1.5">
                <span className="size-3.5 rounded-[5px]" style={{ background: MASTERY[m].fill }} />
                {MASTERY[m].label}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {SUBJECTS.map((s) => (
            <section key={s.id} className="panel p-5" aria-label={s.name}>
              <h3 className="flex items-center gap-2 text-[21px] font-extrabold">
                <Prop name={SUBJECT_STYLE[s.id].prop} className="size-10" />
                {s.name}
              </h3>
              <ul className="mt-4 flex flex-col gap-1.5">
                {s.topics.map((t) => (
                  <TopicBar key={t.id} name={t.name} href={`/practice/run?subject=${s.id}&topic=${t.id}&difficulty=standard`} stat={data.topics.find((x) => x.subject === s.id && x.topic === t.id)} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </motion.section>
      )}
    </main>
  );
}

/** A topic as a bar filled to its accuracy. Tapping it starts a set. */
function TopicBar({ name, href, stat }: { name: string; href: string; stat?: TopicStat }) {
  const level = masteryOf(stat);
  const m = MASTERY[level];
  return (
    <li>
      <Link href={href} aria-label={`${name}: ${m.label}${stat ? `, ${stat.correct} of ${stat.answered} right` : ""}. Practise`} className="group relative flex min-h-12 items-center justify-between gap-3 overflow-hidden rounded-[16px] bg-raised px-3.5 py-2 text-[16px] font-semibold">
        <span className="absolute inset-y-0 left-0 transition-[filter] group-hover:brightness-95" style={{ width: level === "new" ? 0 : `${Math.max(8, (stat?.accuracy ?? 0) * 100)}%`, background: m.fill }} />
        <span className="relative leading-tight" style={{ color: level === "strong" ? m.ink : "var(--ink)" }}>
          {name}
        </span>
        <span className="relative rounded-full bg-card px-2 py-0.5 text-[14px] font-bold tabular-nums">{stat ? `${stat.correct}/${stat.answered}` : "–"}</span>
      </Link>
    </li>
  );
}

const WEEKS = 15;

/** One square a day, darker for more questions. */
function Heatmap({ data }: { data: ProgressData }) {
  const byDay = new Map(data.days.map((d) => [d.day, d.answered]));
  const start = addDays(weekKey(data.today), -(WEEKS - 1) * 7);
  const weeks = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  const shade = (n: number) => (n === 0 ? "var(--raised)" : n < 8 ? "color-mix(in oklab, var(--accent) 35%, var(--raised))" : n < 20 ? "color-mix(in oklab, var(--accent) 68%, var(--raised))" : "var(--accent)");
  const active = data.days.filter((d) => d.day >= start).length;
  return (
    <div className="mt-4">
      <div className="flex gap-1.5" role="img" aria-label={`Practised on ${active} of the last ${WEEKS * 7} days`}>
        {weeks.map((days, i) => (
          <div key={days[0]} className={`flex flex-1 flex-col gap-1.5 ${i < 3 ? "max-[430px]:hidden" : ""}`}>
            {days.map((day) => (
              <span key={day} title={day <= data.today ? `${showDay(day)}: ${byDay.get(day) ?? 0} questions` : undefined} className={`aspect-square w-full rounded-[5px] ${day === data.today ? "outline-2 outline-offset-1 outline-ink" : ""}`} style={{ background: day > data.today ? "transparent" : shade(byDay.get(day) ?? 0) }} />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex justify-between text-[14px] text-ink-2">
        <span>{showDay(start)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}
