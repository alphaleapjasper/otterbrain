import type { Transition } from "motion/react";

/** One easing curve for the whole product (unslop tokens). */
export const EASE = [0.22, 1, 0.36, 1] as const;

export const DURATION = {
  fast: 0.14,
  base: 0.2,
  slow: 0.36,
} as const;

export const tween = (duration: number = DURATION.base, delay = 0): Transition => ({
  type: "tween",
  ease: EASE,
  duration,
  delay,
});

/** Critically damped: follows a finger, never bounces. */
export const SPRING: Transition = { type: "spring", stiffness: 500, damping: 40, mass: 1 };

/** Layout changes (bubbles growing, explanations expanding). */
export const LAYOUT: Transition = { type: "tween", ease: EASE, duration: DURATION.slow };

/** Playful pop for rewards and correct answers: overshoots a little, settles fast. */
export const POP: Transition = { type: "spring", stiffness: 600, damping: 18, mass: 0.8 };

/** Soft landing for sheets and cards sliding in. */
export const BOUNCE_IN: Transition = { type: "spring", stiffness: 420, damping: 28 };

/** A gentle side-to-side shake for a wrong answer (x offsets in px). */
export const SHAKE_X = [0, -8, 8, -6, 6, -3, 0];
export const SHAKE: Transition = { duration: 0.42, ease: "easeInOut" };

export const PRESS_SCALE = 0.97;
export const RISE_PX = 6;
export const STAGGER_S = 0.04;
export const MAX_STAGGERED = 5;

/** Delay for the nth item of a one-off entrance; items past the cap enter together. */
export const staggerDelay = (index: number): number =>
  Math.min(index, MAX_STAGGERED - 1) * STAGGER_S;

export const enterFromBelow = (index = 0) => ({
  initial: { opacity: 0, y: RISE_PX },
  animate: { opacity: 1, y: 0 },
  transition: tween(DURATION.slow, staggerDelay(index)),
});
