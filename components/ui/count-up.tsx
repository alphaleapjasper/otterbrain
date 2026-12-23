"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";
import { EASE } from "@/lib/motion";

/** Counts up to a number once. Half marks keep their ".5". */
export function CountUp({ to, prefix = "", suffix = "", delay = 0.4 }: { to: number; prefix?: string; suffix?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const value = useMotionValue(reduce ? to : 0);
  const decimals = Number.isInteger(to) ? 0 : 1;
  const text = useTransform(value, (v) => `${prefix}${v.toFixed(decimals)}${suffix}`);
  useEffect(() => {
    if (reduce) {
      value.set(to);
      return;
    }
    const controls = animate(value, to, { duration: 0.9, ease: EASE, delay });
    return () => controls.stop();
  }, [delay, reduce, to, value]);
  return (
    <>
      <motion.span aria-hidden>{text}</motion.span>
      <span className="sr-only">{`${prefix}${to}${suffix}`}</span>
    </>
  );
}
