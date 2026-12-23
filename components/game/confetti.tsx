"use client";

import { motion, useReducedMotion } from "motion/react";

const COLOURS = ["var(--xp)", "var(--accent)", "var(--shell)", "var(--sky)", "var(--flame)"];
const PIECES = 36;

/** Deterministic pseudo-random in [0, 1) so render stays pure. */
function rand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const pieces = Array.from({ length: PIECES }, (_, i) => {
  const angle = (i / PIECES) * Math.PI * 2 + rand(i) * 0.4;
  const power = 140 + rand(i + 99) * 160;
  return {
    id: i,
    x: Math.cos(angle) * power,
    y: Math.sin(angle) * power * 0.7 - 120,
    fall: 220 + rand(i + 7) * 160,
    rotate: (rand(i + 3) - 0.5) * 720,
    size: 7 + rand(i + 11) * 7,
    round: rand(i + 5) > 0.6,
    colour: COLOURS[i % COLOURS.length],
    delay: rand(i + 17) * 0.12,
  };
});

/** A one-off burst of confetti from the centre of its parent. Nothing loops. */
export function Confetti({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-visible ${className}`}>
      <div className="absolute top-1/3 left-1/2">
        {pieces.map((p) => (
          <motion.span
            key={p.id}
            className="absolute block"
            style={{
              width: p.size,
              height: p.round ? p.size : p.size * 0.5,
              borderRadius: p.round ? "50%" : 2,
              background: p.colour,
            }}
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.4 }}
            animate={{
              x: [0, p.x, p.x * 1.1],
              y: [0, p.y, p.y + p.fall],
              rotate: p.rotate,
              opacity: [1, 1, 0],
              scale: 1,
            }}
            transition={{ duration: 1.6, delay: p.delay, ease: ["easeOut", "easeIn"], times: [0, 0.35, 1] }}
          />
        ))}
      </div>
    </div>
  );
}
