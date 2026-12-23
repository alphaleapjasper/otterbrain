"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { MAX_FREEZES } from "@/lib/game/streak";
import { streakNow, xpTodayNow } from "@/lib/game/state";
import { SUBJECTS, type SubjectId } from "@/lib/syllabus";
import { DURATION, POP, tween } from "@/lib/motion";
import { play } from "@/lib/sfx";
import { GoalRing } from "../game/goal-ring";
import { updateGame, useGame } from "../game/use-game";
import { SUBJECT_STYLE } from "../game/subject-icon";
import { Prop } from "../ui/prop";

/** Floats over the map: which river, and how today is going. */
export function Hud() {
  const { state, today } = useGame();
  const [panel, setPanel] = useState<"streak" | "goal" | null>(null);
  const router = useRouter();
  const streak = streakNow(state, today);
  const xp = xpTodayNow(state, today);
  const lit = state.streak.lastDay === today && today !== null;
  const left = Math.max(0, state.dailyGoal - xp);

  useEffect(() => {
    if (!panel) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as HTMLElement).closest("[data-hud]")) setPanel(null);
    };
    window.addEventListener("keydown", close);
    window.addEventListener("pointerdown", close);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("pointerdown", close);
    };
  }, [panel]);

  return (
    <div data-hud className="pointer-events-none sticky top-0 z-30 h-0">
      <div className="flex items-start justify-between gap-2 px-3 pt-3 md:px-6 md:pt-5 lg:pr-[392px]">
        <div role="radiogroup" aria-label="Subject" className="pointer-events-auto flex rounded-full bg-card p-1 shadow-float">
          {SUBJECTS.map((s) => {
            const on = state.subject === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={s.name}
                onClick={() => {
                  play("tap");
                  updateGame((g) => ({ ...g, subject: s.id as SubjectId }));
                }}
                className="relative flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2 font-display text-[16px] font-bold"
              >
                {on && <motion.span layoutId="hud-subject" transition={POP} className="absolute inset-0 rounded-full" style={{ background: SUBJECT_STYLE[s.id].soft }} />}
                <Prop name={SUBJECT_STYLE[s.id].prop} className="relative size-7" />
                <span className={`relative pr-1.5 ${on ? "hidden min-[430px]:inline" : "hidden sm:inline"} ${on ? SUBJECT_STYLE[s.id].text : "text-ink-2"}`}>{s.name}</span>
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto relative flex rounded-full bg-card p-1 shadow-float">
          <Stat label={`${streak} day streak`} onClick={() => setPanel((p) => (p === "streak" ? null : "streak"))} open={panel === "streak"}>
            <Prop name="flame" dim={!lit} className="size-7" />
            <Num value={streak} />
          </Stat>
          <Stat label={`${state.shells} shells. Open the closet`} onClick={() => router.push("/me")}>
            <Prop name="shell" className="size-7" />
            <Num value={state.shells} />
          </Stat>
          <Stat label={`${xp} of ${state.dailyGoal} XP today`} onClick={() => setPanel((p) => (p === "goal" ? null : "goal"))} open={panel === "goal"} className="lg:hidden">
            <GoalRing xp={xp} goal={state.dailyGoal} size={34} />
          </Stat>

          <AnimatePresence>
            {panel && (
              <motion.div key={panel} initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={POP} className="absolute top-full right-0 mt-2 w-[min(320px,calc(100vw-24px))] origin-top-right rounded-[26px] bg-card p-4 shadow-float">
                {panel === "streak" ? (
                  <div className="flex items-start gap-3">
                    <Prop name="flame" dim={!lit} className="size-14" />
                    <div>
                      <p className="font-display text-[20px] leading-tight font-extrabold">{streak === 0 ? "Light your first flame" : `${streak} day streak`}</p>
                      <p className="mt-1 text-[15px] leading-[21px] text-ink-2">{lit ? "Today is done. See you tomorrow." : `${left} XP to go today.`}</p>
                      <p className="mt-2 flex items-center gap-1.5 text-[14px] font-semibold text-sky-text">
                        <Prop name="freeze" className="size-6" />
                        {state.streak.freezes} of {MAX_FREEZES} freezes, for days you miss
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <GoalRing xp={xp} goal={state.dailyGoal} size={60} stroke={8} />
                    <div>
                      <p className="font-display text-[20px] leading-tight font-extrabold tabular-nums">
                        {xp} / {state.dailyGoal} XP today
                      </p>
                      <p className="mt-1 text-[15px] text-ink-2">{left === 0 ? "Goal reached. Nice work." : `${left} to go.`}</p>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, onClick, open, className = "", children }: { label: string; onClick: () => void; open?: boolean; className?: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-expanded={open} className={`flex h-11 items-center gap-1 rounded-full px-2 transition-colors hover:bg-raised aria-expanded:bg-raised ${className}`}>
      {children}
    </button>
  );
}

function Num({ value }: { value: number }) {
  return (
    <span className="relative overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={value} initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 14, opacity: 0 }} transition={tween(DURATION.base)} className="block font-display text-[18px] font-extrabold tabular-nums">
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
