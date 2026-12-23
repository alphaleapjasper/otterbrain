"use client";

import { motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { EASE } from "@/lib/motion";
import { Otter } from "../otter/otter";
import { PenCircle } from "../papers/score-ring";

const LINES = [
  { text: "5 units = 45", y: 148 },
  { text: "1 unit = 45 ÷ 5 = 9", y: 184 },
  { text: "3 units = 3 × 9 = 26", y: 220 },
];
const LEFT = 36;
/** Rough line ends, used until the handwriting font has loaded and can be measured. */
const GUESS = [170, 232, 252];

/** A printed question, a pupil's handwriting, then the red pen. */
export function PaperDemo({ hand }: { hand: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -160px" });
  const lines = useRef<(SVGTextElement | null)[]>([]);
  const [ends, setEnds] = useState<readonly number[]>(GUESS);
  useEffect(() => {
    let live = true;
    void document.fonts.ready.then(() => {
      if (live) setEnds(lines.current.map((el, i) => (el ? LEFT + el.getComputedTextLength() : GUESS[i])));
    });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div ref={ref} className="relative mx-auto w-full max-w-[520px]">
      <div className="relative rotate-[-1.6deg] rounded-[10px] bg-[#fffefb] px-7 pt-7 pb-8 text-[#1c2b28] shadow-[0_2px_4px_rgb(18_48_43/.1),0_30px_60px_-28px_rgb(18_48_43/.5)] md:px-9 md:pt-9">
        <div className="flex gap-4 font-serif text-[17px] leading-[26px]">
          <b>17.</b>
          <p>The ratio of apples to pears at a stall is 3 : 5. There are 45 pears. How many apples are there?</p>
          <span className="ml-auto shrink-0 self-end text-[15px]">[3]</span>
        </div>
        <svg viewBox="0 118 440 150" className="mt-3 w-full overflow-visible" role="img" aria-label="A pupil's handwritten working: 5 units is 45, 1 unit is 9, 3 units is 3 times 9, written as 26">
          {LINES.map((l, i) => (
            <motion.text key={l.text} ref={(el) => { lines.current[i] = el; }} x={LEFT} y={l.y} fontSize="27" fill="#2453c4" style={{ fontFamily: hand }} initial={{ clipPath: "inset(0 100% 0 0)" }} animate={seen ? { clipPath: "inset(0 0% 0 0)" } : undefined} transition={{ duration: 0.8, ease: "linear", delay: 0.3 + i * 0.85 }}>
              {l.text}
            </motion.text>
          ))}
          <motion.path d={`M${ends[2] - 30} 230 q 9 5 17 0 t 17 1`} stroke="#d2304f" strokeWidth="3.5" fill="none" strokeLinecap="round" initial={{ pathLength: 0, opacity: 0 }} animate={seen ? { pathLength: 1, opacity: 1 } : undefined} transition={{ duration: 0.35, delay: 3.1, opacity: { duration: 0.01, delay: 3.1 } }} />
          {[148, 184].map((y, i) => (
            <motion.path key={y} d={`M${ends[i] + 14} ${y - 10} l7 8 l15 -20`} stroke="#d2304f" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0, opacity: 0 }} animate={seen ? { pathLength: 1, opacity: 1 } : undefined} transition={{ duration: 0.3, delay: 2.9 + i * 0.12, opacity: { duration: 0.01, delay: 2.9 + i * 0.12 } }} />
          ))}
        </svg>
        {seen && (
          <span className="absolute right-7 bottom-10">
            <PenCircle delay={3.5} className="h-[76px] w-[98px] text-[34px] !text-[#c62a4a]">
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.4 }}>
                2/3
              </motion.span>
            </PenCircle>
          </span>
        )}
      </div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={seen ? { opacity: 1, y: 0 } : undefined} transition={{ duration: 0.5, ease: EASE, delay: 4.1 }} className="panel relative z-10 -mt-6 ml-auto flex max-w-[420px] items-center gap-2 p-3 pr-5 text-ink shadow-float">
        <Otter pose="mark" className="size-24 shrink-0" />
        <p className="text-[16px] leading-[24px]">Your method is right, so that’s 2 marks. Check the last step: 3 × 9 is 27, not 26.</p>
      </motion.div>
    </div>
  );
}
