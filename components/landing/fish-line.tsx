"use client";

import { motion } from "motion/react";
import { POP } from "@/lib/motion";
import { Prop } from "../ui/prop";

/** The real schedule: 1, 3, 7 and 16 days after the last go. */
const LEAPS = [
  { day: "Day 1", x: 12, note: "Tomorrow" },
  { day: "Day 4", x: 32, note: "3 days on" },
  { day: "Day 11", x: 56, note: "a week on" },
  { day: "Day 27", x: 86, note: "16 days on" },
];

export function FishLine() {
  return (
    <div className="relative mt-10">
      <svg viewBox="0 0 1000 150" preserveAspectRatio="none" className="h-28 w-full md:h-36" aria-hidden>
        <path d="M0 96 Q 60 20 120 96 T 320 96 Q 440 -30 560 96 Q 710 -60 860 96 Q 940 40 1000 96" fill="none" stroke="var(--sky)" strokeOpacity=".45" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d={`M0 118 q 25 -14 50 0 ${"t 50 0 ".repeat(19)}`} fill="none" stroke="#2aa9b5" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <ol>
        {LEAPS.map((l, i) => (
          <li key={l.day} className="absolute top-3 w-24 -translate-x-1/2 text-center md:top-5" style={{ left: `${l.x}%` }}>
            <motion.div initial={{ opacity: 0, y: 30, scale: 0.6 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, margin: "0px 0px -80px" }} transition={{ ...POP, delay: i * 0.18 }} className="flex flex-col items-center">
              <Prop name={i === LEAPS.length - 1 ? "fish-green" : i % 2 ? "fish-blue" : "fish"} className="size-16 md:size-24" />
              <span className="mt-10 font-display text-[17px] font-extrabold md:text-[20px]">{l.day}</span>
              <span className="text-[14px] text-ink-2 md:text-[16px]">{l.note}</span>
            </motion.div>
          </li>
        ))}
      </ol>
      <div className="h-20" />
    </div>
  );
}
