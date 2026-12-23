"use client";

import { motion } from "motion/react";
import { POP } from "@/lib/motion";
import { OtterFace } from "../otter/otter";
import { useGame } from "./use-game";

interface LessonProgressProps {
  done: number;
  total: number;
}

/** A stretch of river with Kaki at the front. */
export function LessonProgress({ done, total }: LessonProgressProps) {
  const { state } = useGame();
  const pct = total === 0 ? 0 : Math.min(1, done / total);
  return (
    <div className="relative h-4 flex-1" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      <div className="absolute inset-0 overflow-hidden rounded-full bg-raised">
        <motion.div className="h-full rounded-full bg-[#2aa9b5]" initial={false} animate={{ width: `${pct * 100}%` }} transition={POP} />
      </div>
      <motion.div className="absolute -top-3 size-10 -translate-x-1/2 overflow-hidden rounded-full bg-sun shadow-sm" initial={false} animate={{ left: `${Math.max(pct * 100, 3)}%` }} transition={POP}>
        <OtterFace accessory={state.outfit} className="absolute top-[12%] left-[4%] w-[92%]" />
      </motion.div>
    </div>
  );
}
