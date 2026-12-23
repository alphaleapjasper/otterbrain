"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft } from "lucide-react";
import { useState, type ReactNode } from "react";
import { SUBJECT_STYLE } from "@/components/game/subject-icon";
import { currentGame, updateGame, useGame } from "@/components/game/use-game";
import { Otter, type OtterPose } from "@/components/otter/otter";
import { lessonHref } from "@/components/river/links";
import { Prop, type PropName } from "@/components/ui/prop";
import { currentNode } from "@/lib/game/path";
import { DAILY_GOALS, type DailyGoal, type Grade } from "@/lib/game/state";
import { BOUNCE_IN, DURATION, tween } from "@/lib/motion";
import { play } from "@/lib/sfx";
import { SUBJECTS, type SubjectId } from "@/lib/syllabus";

const RIVER: Record<SubjectId, string> = { maths: "Through the heartland", science: "Into the mangroves", english: "Along the quays" };
const GOAL: Record<(typeof DAILY_GOALS)[number]["xp"], PropName> = { 50: "paw", 100: "flame", 200: "rocket" };
const POSE: readonly OtterPose[] = ["wave", "teach", "think", "proud"];
const STEPS = 4;

/** Three quick choices, then straight into the first lesson. */
export function WelcomeFlow() {
  const router = useRouter();
  const { state } = useGame();
  const [step, setStep] = useState(0);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [subject, setSubject] = useState<SubjectId | null>(null);

  const go = (to: number) => {
    play("tap");
    setStep(to);
  };
  const finish = (dailyGoal: DailyGoal) => {
    play("complete");
    updateGame((s) => ({ ...s, onboarded: true, grade: grade ?? s.grade, subject: subject ?? s.subject, dailyGoal }));
    const next = currentNode(currentGame().subject, currentGame().path);
    router.push(next ? lessonHref(next.unit.id, next.node.index) : "/learn");
  };
  const skip = () => {
    updateGame((s) => ({ ...s, onboarded: true }));
    router.push("/learn");
  };

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-[600px] flex-col px-5 pb-10">
      <header className="flex h-20 items-center gap-4">
        <button type="button" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Back" className="flex size-11 items-center justify-center rounded-full text-ink-2 hover:bg-raised disabled:invisible">
          <ArrowLeft className="size-6" strokeWidth={2.75} />
        </button>
        <div className="flex flex-1 gap-1.5" role="img" aria-label={`Step ${step + 1} of ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-sun" : "bg-raised"}`} />
          ))}
        </div>
        <button type="button" onClick={skip} className="h-11 rounded-full px-3 font-display text-[16px] font-bold text-ink-2 hover:bg-raised">
          Skip
        </button>
      </header>

      <div className="flex flex-1 flex-col justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={POSE[step]} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={BOUNCE_IN} className="flex justify-center">
            <Otter pose={POSE[step]} priority className={step === 0 ? "size-72 md:size-80" : "size-44 md:size-52"} />
          </motion.div>
        </AnimatePresence>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={tween(DURATION.base)}>
            {step === 0 && (
              <div className="text-center">
                <h1 className="text-[42px] leading-none font-black md:text-[52px]">Hello! I’m Kaki.</h1>
                <p className="mx-auto mt-4 max-w-[25rem] text-[18px] leading-[28px] text-ink-2">I live on the river. We’ll swim it together, one stone at a time, all the way to the PSLE.</p>
                <button type="button" onClick={() => go(1)} className="btn-3d mt-8 h-15 w-full text-[20px]">
                  Let’s go
                </button>
              </div>
            )}
            {step === 1 && (
              <Step title="Which level are you in?">
                <div className="grid grid-cols-2 gap-3">
                  {(["P5", "P6"] as const).map((g) => (
                    <button key={g} type="button" onClick={() => { setGrade(g); go(2); }} aria-pressed={grade === g} className="card-3d flex h-32 items-center justify-center font-display text-[52px] font-black hover:bg-sun-soft">
                      {g}
                    </button>
                  ))}
                </div>
              </Step>
            )}
            {step === 2 && (
              <Step title="Which river first?">
                <div className="flex flex-col gap-2.5">
                  {SUBJECTS.map((s) => (
                    <Option key={s.id} prop={SUBJECT_STYLE[s.id].prop} title={s.name} detail={RIVER[s.id]} onClick={() => { setSubject(s.id); go(3); }} />
                  ))}
                </div>
              </Step>
            )}
            {step === 3 && (
              <Step title="How much each day?">
                <div className="flex flex-col gap-2.5">
                  {DAILY_GOALS.map((g) => (
                    <Option key={g.xp} prop={GOAL[g.xp]} title={g.name} detail={g.blurb} onClick={() => finish(g.xp)} />
                  ))}
                </div>
                <p className="mt-4 text-center text-[16px] text-ink-2">You can change any of this later.</p>
              </Step>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      {/* Someone who already has progress on another device can carry straight on. */}
      {state.xp > 0 && (
        <button type="button" onClick={skip} className="btn-3d is-ghost h-13 text-[17px]">
          Carry on where I left off
        </button>
      )}
    </main>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h1 className="mt-1 mb-6 text-center text-[34px] leading-none font-black md:text-[42px]">{title}</h1>
      {children}
    </>
  );
}

function Option({ prop, title, detail, onClick }: { prop: PropName; title: string; detail: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="card-3d flex w-full items-center gap-4 p-3 pr-5 text-left hover:bg-sun-soft">
      <Prop name={prop} className="size-15" />
      <span>
        <span className="block font-display text-[22px] leading-tight font-extrabold">{title}</span>
        <span className="block text-[16px] text-ink-2">{detail}</span>
      </span>
    </button>
  );
}
