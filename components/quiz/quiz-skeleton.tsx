"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { DURATION, tween } from "@/lib/motion";
import { Otter } from "../otter/otter";

const TIPS = [
  "Underline what the question is asking for.",
  "Draw a model when you see “as many as” or “more than”.",
  "Check your units before you write the answer.",
  "Stuck? Work backwards from the last number.",
  "In Science, say what changed and why.",
];
const TIP_EVERY = 4200;

/** Shown while questions are being written. Lessons from the bank skip straight past it. */
export function QuizSkeleton({ label = "Getting your questions" }: { label?: string }) {
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTip((t) => (t + 1) % TIPS.length), TIP_EVERY);
    return () => clearInterval(id);
  }, []);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 px-6 pb-16 text-center" aria-busy="true">
      <Otter pose="think" priority className="size-56" />
      <p className="font-display text-[24px] font-extrabold" role="status">
        {label}
      </p>
      <div className="relative mt-1 h-14 w-full max-w-[24rem] text-[17px] leading-[26px] text-ink-2">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={tip} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={tween(DURATION.base)}>
            {TIPS[tip]}
          </motion.p>
        </AnimatePresence>
      </div>
    </main>
  );
}
