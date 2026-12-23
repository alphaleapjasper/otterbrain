"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { EASE, DURATION } from "@/lib/motion";

/** Every motion component follows the user's reduced-motion setting and shares one curve. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "tween", ease: EASE, duration: DURATION.base }}>
      {children}
    </MotionConfig>
  );
}
