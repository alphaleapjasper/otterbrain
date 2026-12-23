"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Suspense, use, type ReactNode } from "react";
import type { Plan } from "@/lib/data/plan";
import { currentNode, LESSONS_PER_UNIT } from "@/lib/game/path";
import { streakNow, xpTodayNow } from "@/lib/game/state";
import { addDays, weekKey } from "@/lib/game/streak";
import { SUBJECT_STYLE } from "../game/subject-icon";
import { GoalRing } from "../game/goal-ring";
import { useGame } from "../game/use-game";
import { Prop, type PropName } from "../ui/prop";
import { lessonHref } from "./links";

const DAY = ["M", "T", "W", "T", "F", "S", "S"];
const weekday = new Intl.DateTimeFormat("en-SG", { weekday: "long", timeZone: "UTC" });

/** Today at a glance, and the most useful things to do next. */
export function TodayPanel({ plan }: { plan: Promise<Plan> }) {
  const { state, today } = useGame();
  const next = currentNode(state.subject, state.path);
  const xp = xpTodayNow(state, today);
  return (
    <div className="flex flex-col gap-3">
      <section className="panel p-5" aria-label="Today">
        <div className="flex items-center gap-4">
          <GoalRing xp={xp} goal={state.dailyGoal} size={72} stroke={9} />
          <div>
            <p className="font-display text-[30px] leading-none font-black tabular-nums">
              {xp}
              <span className="text-[19px] font-bold text-ink-3"> / {state.dailyGoal} XP</span>
            </p>
            <p className="mt-1.5 text-[15px] text-ink-2">{xp >= state.dailyGoal ? "Today’s goal is done." : `${state.dailyGoal - xp} to reach today’s goal.`}</p>
          </div>
        </div>
        <WeekStrip />
      </section>

      <section className="panel p-2.5" aria-label="Up next">
        <ul>
          <Suspense fallback={null}>
            <PlanRows plan={plan} />
          </Suspense>
          {next && (
            <Row
              href={lessonHref(next.unit.id, next.node.index)}
              prop={SUBJECT_STYLE[state.subject].prop}
              title={next.unit.name}
              detail={next.node.kind === "checkpoint" ? "Unit checkpoint" : `Lesson ${next.node.index + 1} of ${LESSONS_PER_UNIT}`}
            />
          )}
          <Row href="/practice" prop="target" title="Practise any topic" detail="Pick a topic and a level" />
        </ul>
      </section>
    </div>
  );
}

function PlanRows({ plan }: { plan: Promise<Plan> }) {
  const { due, nextDue, weak } = use(plan);
  return (
    <>
      {due > 0 && <Row href="/review" prop="fish" title={`${due} ${due === 1 ? "fish" : "fish"} to catch`} detail="Questions that got away" strong />}
      {due === 0 && nextDue && <Row href="/review" prop="fish" title="Nothing to catch today" detail={`Next one swims back ${weekday.format(new Date(`${nextDue}T00:00:00Z`))}`} />}
      {weak && <Row href={`/practice/run?subject=${weak.subject}&topic=${weak.topic}&difficulty=standard`} prop="lens" title={`Work on ${weak.topicName.toLowerCase()}`} detail={`${Math.round(weak.accuracy * 100)}% right so far`} />}
    </>
  );
}

function Row({ href, prop, title, detail, strong = false }: { href: string; prop: PropName; title: string; detail: ReactNode; strong?: boolean }) {
  return (
    <li>
      <Link href={href} className={`group flex items-center gap-3 rounded-[20px] p-2.5 transition-colors ${strong ? "bg-sun-soft" : "hover:bg-raised"}`}>
        <Prop name={prop} className="size-12" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[17px] leading-tight font-bold">{title}</span>
          <span className="mt-0.5 block text-[14px] text-ink-2">{detail}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2.75} />
      </Link>
    </li>
  );
}

/** Monday to Sunday, with the days the goal was met. */
export function WeekStrip() {
  const { state, today } = useGame();
  if (!today) return <div className="mt-4 h-[52px]" />;
  const monday = weekKey(today);
  const { lastDay } = state.streak;
  const count = streakNow(state, today);
  const first = lastDay ? addDays(lastDay, -(count - 1)) : null;
  return (
    <ol className="mt-4 grid grid-cols-7 gap-1" aria-label={`${count} day streak`}>
      {DAY.map((letter, i) => {
        const day = addDays(monday, i);
        const lit = Boolean(first && lastDay && count > 0 && day >= first && day <= lastDay);
        return (
          <li key={day} className={`flex flex-col items-center gap-1 rounded-[14px] py-1.5 ${day === today ? "bg-raised" : ""}`}>
            <span className={`font-display text-[14px] font-bold ${day === today ? "text-ink" : "text-ink-3"}`}>{letter}</span>
            {lit ? <Prop name="flame" className="size-6" /> : <span className="my-1 size-4 rounded-full bg-hair" />}
          </li>
        );
      })}
    </ol>
  );
}
