"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * A score circled in red pen, the way a teacher would. Drawn on when it first appears.
 * To place it, position a wrapper: the ring is already the positioned parent of its own drawing.
 */
export function PenCircle({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <span className={`relative inline-flex items-center justify-center text-bad ${className}`}>
      <svg viewBox="0 0 120 100" className="absolute inset-0 size-full overflow-visible" fill="none" aria-hidden="true" preserveAspectRatio="none">
        <motion.path
          d="M74 7C44 1 10 16 6 46c-4 30 24 48 56 47 31-1 54-20 52-46C112 22 84 6 52 10"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={reduce ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.7, delay, ease: "easeInOut", opacity: { duration: 0.01, delay } }}
        />
      </svg>
      <span className="relative font-display font-black tabular-nums">{children}</span>
    </span>
  );
}
