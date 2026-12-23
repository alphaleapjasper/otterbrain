"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { SUBJECT_STYLE } from "@/components/game/subject-icon";
import { useGame } from "@/components/game/use-game";
import { Pills } from "@/components/papers/library-view";
import { Otter } from "@/components/otter/otter";
import { DURATION, POP, tween } from "@/lib/motion";
import { play } from "@/lib/sfx";
import { DIFFICULTIES, SUBJECTS, findSubject, type Difficulty } from "@/lib/syllabus";

const LEVEL: Record<Difficulty, string> = { foundation: "Warm-up", standard: "Standard", challenging: "Challenge" };

export function PracticePicker() {
  const router = useRouter();
  const params = useSearchParams();
  const { state } = useGame();
  const [picked, setPicked] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("standard");
  const subject = findSubject(picked ?? params.get("subject") ?? state.subject) ?? SUBJECTS[0];
  const href = topic ? `/practice/run?subject=${subject.id}&topic=${topic}&difficulty=${difficulty}` : null;

  return (
    <main className="mx-auto w-full max-w-[1000px] px-5 pt-5 pb-40 md:px-10 md:pt-9">
      <Link href="/learn" className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-display text-[16px] font-bold text-ink-2 hover:bg-raised">
        <ArrowLeft className="size-5" strokeWidth={3} /> River
      </Link>
      <div className="flex items-end justify-between gap-4">
        <div className="pb-2">
          <h1 className="text-[40px] leading-none font-black md:text-[56px]">Practise anything</h1>
          <p className="mt-3 text-[17px] text-ink-2 md:text-[18px]">Eight questions, marked as you go.</p>
        </div>
        <Otter pose="teach" priority className="-mb-4 hidden size-44 shrink-0 min-[460px]:block md:size-52" />
      </div>

      <div className="mt-7 flex flex-wrap gap-2.5">
        <Pills
          label="Subject"
          value={subject.id}
          options={SUBJECTS.map((s) => [s.id, s.name] as const)}
          onChange={(v) => {
            setPicked(v);
            setTopic(null);
          }}
        />
        <Pills label="Difficulty" value={difficulty} options={DIFFICULTIES.map((d) => [d, LEVEL[d]] as const)} onChange={(v) => setDifficulty(v as Difficulty)} />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.ul key={subject.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={tween(DURATION.fast)} role="radiogroup" aria-label="Topic" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
          {subject.topics.map((t, i) => {
            const on = topic === t.id;
            return (
              <li key={t.id} role="none" className="flex">
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    play("tap");
                    setTopic(t.id);
                  }}
                  onDoubleClick={() => router.push(`/practice/run?subject=${subject.id}&topic=${t.id}&difficulty=${difficulty}`)}
                  className="relative flex min-h-[104px] w-full flex-col justify-between gap-3 overflow-hidden rounded-[24px] p-4 text-left font-display text-[18px] leading-[21px] font-extrabold transition-transform hover:-translate-y-0.5 md:text-[20px] md:leading-[23px]"
                  style={{ background: on ? "var(--sun)" : SUBJECT_STYLE[subject.id].soft, color: on ? "var(--sun-ink)" : "var(--ink)" }}
                >
                  <span className="text-[17px] font-black tabular-nums" style={{ color: on ? "var(--sun-ink)" : SUBJECT_STYLE[subject.id].ink }}>{i + 1}</span>
                  {t.name}
                </button>
              </li>
            );
          })}
        </motion.ul>
      </AnimatePresence>

      <AnimatePresence>
        {href && (
          <motion.div initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={POP} className="fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-30 px-5 md:bottom-7 md:pl-[128px]">
            <Link href={href} transitionTypes={["nav-forward"]} className="btn-3d mx-auto flex h-15 w-full max-w-[420px] text-[20px] shadow-float">
              Start {subject.topics.find((t) => t.id === topic)?.name.toLowerCase()}
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
