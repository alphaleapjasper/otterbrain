"use client";

import { motion } from "motion/react";
import { BOUNCE_IN } from "@/lib/motion";

const DAYS = [
  { day: "Mon", total: 14, right: 11 },
  { day: "Tue", total: 8, right: 6 },
  { day: "Wed", total: 0, right: 0 },
  { day: "Thu", total: 16, right: 14 },
  { day: "Fri", total: 6, right: 4 },
  { day: "Sat", total: 18, right: 15 },
  { day: "Sun", total: 0, right: 0 },
];
const MOST = Math.max(...DAYS.map((d) => d.total));

export function SampleBars() {
  return (
    <ol className="mt-5 grid h-32 grid-cols-7 items-end gap-2.5" aria-label="Sample week">
      {DAYS.map((d, i) => (
        <li key={d.day} className="flex h-full flex-col items-center justify-end gap-1.5">
          <motion.span initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ ...BOUNCE_IN, delay: 0.2 + i * 0.05 }} className="relative w-full overflow-hidden rounded-[9px] bg-accent-soft" style={{ height: d.total ? `${(d.total / MOST) * 100}%` : 6, originY: 1 }}>
            <span className="absolute inset-x-0 bottom-0 bg-accent" style={{ height: d.total ? `${(d.right / d.total) * 100}%` : 0 }} />
          </motion.span>
          <span className="text-[14px] text-ink-2">{d.day}</span>
        </li>
      ))}
    </ol>
  );
}
