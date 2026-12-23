"use client";

import { motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { MarkResult } from "@/lib/papers/marking";
import { BOUNCE_IN } from "@/lib/motion";
import { questionLabel } from "@/lib/papers/schema";
import { Sheet } from "../ui/sheet";
import { QuestionReview, TONE, fmt } from "./question-review";

interface ReviewGridProps {
  results: readonly MarkResult[];
  crops: Record<string, string>;
}

/** Short tile label: "Q4", or "P2 · Q5" for Paper 2. */
const shortLabel = (n: string) => {
  const m = /^P(\d)-(.+)$/.exec(n);
  return m ? `P${m[1]} · Q${m[2]}` : `Q${n}`;
};

/** Every marked question at a glance; tap one to read its feedback. */
export function ReviewGrid({ results, crops }: ReviewGridProps) {
  const [open, setOpen] = useState<number | null>(null);
  const current = open === null ? null : results[open];

  const step = useCallback(
    (by: number) => setOpen((i) => (i === null ? i : Math.min(results.length - 1, Math.max(0, i + by)))),
    [results.length],
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step]);

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {results.map((r, i) => {
          const tone = TONE[r.verdict];
          return (
            <motion.li
              key={r.n}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ ...BOUNCE_IN, delay: Math.min(i, 12) * 0.025 }}
            >
              <button
                type="button"
                onClick={() => setOpen(i)}
                aria-label={`${questionLabel(r.n)}: ${tone.label}, ${fmt(r.marksAwarded)} out of ${r.marks}`}
                className={`group flex w-full flex-col overflow-hidden rounded-[22px] border-2 bg-card text-left transition-transform hover:-translate-y-0.5 active:translate-y-0 ${tone.ring}`}
              >
                <span className="relative block aspect-[4/3] w-full overflow-hidden border-b border-hair bg-white">
                  {crops[r.n] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a local data URL of the student's own page
                    <img src={crops[r.n]} alt="" className="absolute inset-0 size-full object-contain object-top p-1.5" />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center p-3 text-center font-display text-[20px] font-extrabold break-words text-[#12302b]">{r.studentAnswer || "Blank"}</span>
                  )}
                </span>
                <span className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${tone.badge}`}>
                      <tone.Icon className="size-4" strokeWidth={3.2} aria-hidden="true" />
                    </span>
                    <span className="truncate font-display text-[17px] font-bold">{shortLabel(r.n)}</span>
                  </span>
                  <span className="rounded-xl bg-raised px-2 py-0.5 font-display text-[15px] font-bold tabular-nums">
                    {fmt(r.marksAwarded)}/{r.marks}
                  </span>
                </span>
              </button>
            </motion.li>
          );
        })}
      </ul>

      <Sheet open={current !== null} onClose={() => setOpen(null)} title={current ? questionLabel(current.n) : ""} wide>
        {current && open !== null && (
          <div className="flex flex-col gap-3">
            <QuestionReview key={current.n} result={current} crop={crops[current.n]} index={0} bare />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => step(-1)} disabled={open === 0} className="btn-3d is-ghost h-12 text-[16px] disabled:opacity-40">
                <ChevronLeft className="size-5" strokeWidth={2.6} /> Previous
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                disabled={open === results.length - 1}
                className="btn-3d is-ghost h-12 text-[16px] disabled:opacity-40"
              >
                Next <ChevronRight className="size-5" strokeWidth={2.6} />
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}
