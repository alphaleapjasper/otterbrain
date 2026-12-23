"use client";

import { motion } from "motion/react";
import { POP } from "@/lib/motion";
import { Prop } from "../ui/prop";

interface GoalRingProps {
  xp: number;
  goal: number;
  size?: number;
  stroke?: number;
  className?: string;
}

/** Daily-goal ring: fills as today's XP grows, turns jade when the goal is met. */
export function GoalRing({ xp, goal, size = 36, stroke = 5, className }: GoalRingProps) {
  const pct = goal > 0 ? Math.min(1, xp / goal) : 0;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${className ?? ""}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--raised)" strokeWidth={stroke} />
        {pct > 0 && (
          <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={pct >= 1 ? "var(--accent)" : "var(--sun)"} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - pct) }} transition={POP} />
        )}
      </svg>
      <span className="absolute" style={{ width: size * 0.62, height: size * 0.62 }}>
        <Prop name="bolt" className="size-full" />
      </span>
    </span>
  );
}
