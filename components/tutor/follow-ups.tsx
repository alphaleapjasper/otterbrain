"use client";

import { motion } from "motion/react";
import { staggerDelay, tween, DURATION } from "@/lib/motion";

const CHIPS = ["Give me another hint", "Show me the full working", "Explain it more simply", "Give me one like this to try"] as const;

/** The replies students reach for most, one tap away. */
export function FollowUps({ onPick }: { onPick: (text: string) => void }) {
  return (
    <ul className="flex flex-wrap gap-2 pl-[60px]" aria-label="Quick replies">
      {CHIPS.map((c, i) => (
        <motion.li key={c} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={tween(DURATION.base, staggerDelay(i))}>
          <button type="button" onClick={() => onPick(c)} className="h-11 rounded-full bg-raised px-4 font-display text-[15px] font-bold text-ink-2 transition-colors hover:bg-sun-soft hover:text-ink">
            {c}
          </button>
        </motion.li>
      ))}
    </ul>
  );
}
