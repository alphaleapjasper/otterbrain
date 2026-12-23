"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import type { Badge } from "@/lib/game/badges";
import { findUnit } from "@/lib/game/path";
import { addDays } from "@/lib/game/streak";
import { POP } from "@/lib/motion";
import { play, type Sfx } from "@/lib/sfx";
import { Otter } from "../otter/otter";
import { Prop } from "../ui/prop";
import { BadgeMedal } from "./badge-medal";
import { Confetti } from "./confetti";
import { useGame } from "./use-game";

export type Celebration =
  | { kind: "streak"; count: number; broken: boolean; earnedFreeze: boolean; today: string }
  | { kind: "badge"; badge: Badge }
  | { kind: "level"; level: number }
  | { kind: "unit"; unitId: string };

/** What a finished lesson, paper or review can change. */
interface Changes {
  streak: number;
  streakExtended: boolean;
  streakBroken: boolean;
  earnedFreeze: boolean;
  levelBefore: number;
  levelAfter: number;
  newBadges: readonly Badge[];
  unitCompleted?: string | null;
}

/** The screens to play, in order. */
export function celebrationsFor(events: Changes | null | undefined, day: string): Celebration[] {
  if (!events) return [];
  return [
    ...(events.streakExtended ? [{ kind: "streak", count: events.streak, broken: events.streakBroken, earnedFreeze: events.earnedFreeze, today: day } as const] : []),
    ...(events.unitCompleted ? [{ kind: "unit", unitId: events.unitCompleted } as const] : []),
    ...events.newBadges.map((badge) => ({ kind: "badge", badge }) as const),
    ...(events.levelAfter > events.levelBefore ? [{ kind: "level", level: events.levelAfter } as const] : []),
  ];
}

const SOUND: Record<Celebration["kind"], Sfx> = { streak: "streak", badge: "reward", level: "levelup", unit: "complete" };
const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

/** Plays each celebration full screen, then calls onDone. */
export function CelebrationFlow({ queue, onDone }: { queue: readonly Celebration[]; onDone: () => void }) {
  const [at, setAt] = useState(0);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col">
      <AnimatePresence mode="wait">
        <CelebrationScreen key={at} item={queue[at]} />
      </AnimatePresence>
      <div className="fixed inset-x-0 bottom-0 z-20 px-5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[560px]">
          <button type="button" onClick={() => (at + 1 < queue.length ? setAt(at + 1) : onDone())} className="btn-3d h-15 w-full text-[20px]" autoFocus>
            Continue
          </button>
        </div>
      </div>
    </main>
  );
}

function CelebrationScreen({ item }: { item: Celebration }) {
  useEffect(() => {
    play(SOUND[item.kind]);
  }, [item]);
  return (
    <motion.section initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={POP} className="relative flex flex-1 flex-col items-center justify-center px-5 pb-32 text-center" aria-live="polite">
      {item.kind === "streak" && <StreakBody {...item} />}
      {item.kind === "badge" && <BadgeBody badge={item.badge} />}
      {item.kind === "level" && <LevelBody level={item.level} />}
      {item.kind === "unit" && <UnitBody unitId={item.unitId} />}
    </motion.section>
  );
}

function StreakBody({ count, broken, earnedFreeze, today }: { count: number; broken: boolean; earnedFreeze: boolean; today: string }) {
  const reduce = useReducedMotion();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <>
      <motion.div initial={{ scale: 0.2, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...POP, delay: 0.1 }}>
        <motion.div animate={reduce ? undefined : { scale: [1, 1.07, 1] }} transition={{ duration: 0.6, delay: 0.7, repeat: 2 }}>
          <Prop name="flame" className="size-52" />
        </motion.div>
      </motion.div>
      <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...POP, delay: 0.3 }} className="font-display text-[104px] leading-[0.85] font-black text-flame tabular-nums">
        {count}
      </motion.p>
      <h1 className="mt-3 text-[30px] font-extrabold">day streak</h1>
      <p className="mt-1 max-w-[22rem] text-[18px] leading-[27px] text-ink-2">
        {broken ? "A fresh start. Reach your goal tomorrow and it grows." : count === 1 ? "Come back tomorrow to make it two." : "Today’s goal, done again."}
      </p>
      <ol className="mt-6 flex gap-1.5" aria-hidden>
        {days.map((day, i) => {
          const lit = i >= 7 - Math.min(count, 7);
          return (
            <li key={day} className="flex w-11 flex-col items-center gap-1">
              <span className="font-display text-[14px] font-bold text-ink-3">{WEEKDAY[new Date(`${day}T00:00:00Z`).getUTCDay()]}</span>
              <motion.span initial={{ scale: lit ? 0 : 1 }} animate={{ scale: 1 }} transition={{ ...POP, delay: 0.5 + i * 0.06 }} className="flex size-10 items-center justify-center rounded-full bg-raised">
                {lit && <Prop name="flame" className="size-8" />}
              </motion.span>
            </li>
          );
        })}
      </ol>
      {earnedFreeze && (
        <p className="mt-6 flex items-center gap-2 rounded-full bg-sky-soft py-1.5 pr-5 pl-2 font-display text-[17px] font-bold text-sky-text">
          <Prop name="freeze" className="size-9" /> You earned a streak freeze
        </p>
      )}
    </>
  );
}

function BadgeBody({ badge }: { badge: Badge }) {
  return (
    <>
      <Confetti />
      <motion.div initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...POP, delay: 0.1 }}>
        <BadgeMedal badge={badge} earned size={196} />
      </motion.div>
      <p className="mt-8 font-display text-[18px] font-bold text-ink-2">New badge</p>
      <h1 className="mt-1 text-[40px] leading-none font-black">{badge.name}</h1>
      <p className="mt-3 text-[18px] text-ink-2">{badge.description}</p>
    </>
  );
}

function LevelBody({ level }: { level: number }) {
  return (
    <>
      <Confetti />
      <motion.div className="relative flex size-56 items-center justify-center" initial={{ scale: 0, rotate: 60 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...POP, delay: 0.1 }}>
        <Prop name="star" className="absolute inset-0 size-full" />
        <span className="relative mt-5 font-display text-[64px] font-black text-[#6b4300] tabular-nums">{level}</span>
      </motion.div>
      <h1 className="mt-4 text-[42px] leading-none font-black">Level {level}</h1>
      <p className="mt-3 text-[18px] text-ink-2">Further up the river than ever.</p>
    </>
  );
}

function UnitBody({ unitId }: { unitId: string }) {
  const { state } = useGame();
  return (
    <>
      <Confetti />
      <Otter pose="trophy" accessory={state.outfit} priority className="size-72" />
      <h1 className="mt-2 text-[38px] leading-none font-black">{findUnit(unitId)?.name ?? "Unit"} complete</h1>
      <p className="mt-3 text-[18px] text-ink-2">A new stretch of river is open.</p>
    </>
  );
}
