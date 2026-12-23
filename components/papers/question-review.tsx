"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Check, Minus, RefreshCw, X } from "lucide-react";
import type { MarkResult, Verdict } from "@/lib/papers/marking";
import { BOUNCE_IN } from "@/lib/motion";
import { questionLabel } from "@/lib/papers/schema";
import { MathMarkdown } from "../math-markdown";
import { Prop } from "../ui/prop";

export const TUTOR_HANDOFF_KEY = "kaki-tutor-handoff";

export const TONE: Record<Verdict, { ring: string; badge: string; label: string; Icon: typeof Check }> = {
  correct: { ring: "border-accent/50", badge: "bg-accent text-accent-ink", label: "Correct", Icon: Check },
  partial: { ring: "border-xp-edge/50", badge: "bg-sun text-sun-ink", label: "Some marks", Icon: Minus },
  wrong: { ring: "border-bad/50", badge: "bg-bad text-bad-ink", label: "Not yet", Icon: X },
  blank: { ring: "border-hair-strong", badge: "bg-raised text-ink-2", label: "Left blank", Icon: Minus },
};

export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

interface QuestionReviewProps {
  result: MarkResult;
  crop?: string;
  index: number;
  /** Inside a panel that already names the question: no card border, no repeated title. */
  bare?: boolean;
}

/** One marked question: the student's page, their answer, the right answer and how to get it. */
export function QuestionReview({ result, crop, index, bare = false }: QuestionReviewProps) {
  const router = useRouter();
  const tone = TONE[result.verdict];
  const lost = result.marksAwarded < result.marks;

  const handOff = (text: string) => {
    try {
      sessionStorage.setItem(TUTOR_HANDOFF_KEY, JSON.stringify({ text, image: crop ?? null }));
    } catch {
      // Too big for session storage: send the text only.
      sessionStorage.setItem(TUTOR_HANDOFF_KEY, JSON.stringify({ text, image: null }));
    }
    router.push("/tutor");
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...BOUNCE_IN, delay: Math.min(index, 6) * 0.04 }}
      className={bare ? "bg-card" : `overflow-hidden rounded-[26px] border-2 bg-card ${tone.ring}`}
      aria-label={`${questionLabel(result.n)}: ${fmt(result.marksAwarded)} out of ${result.marks}`}
    >
      <header className="flex items-center gap-3 px-4 pt-4">
        <span className={`flex size-10 items-center justify-center rounded-full ${tone.badge}`}>
          <tone.Icon className="size-5" strokeWidth={3.2} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          {bare ? (
            <p className="text-[19px] leading-tight font-bold">{tone.label}</p>
          ) : (
            <>
              <h3 className="text-[19px] leading-tight font-bold">{questionLabel(result.n)}</h3>
              <p className="text-[14px] font-semibold text-ink-2">{tone.label}</p>
            </>
          )}
        </div>
        <span className="rounded-2xl bg-raised px-3 py-1.5 font-display text-[18px] font-bold tabular-nums">
          {fmt(result.marksAwarded)}/{result.marks}
        </span>
      </header>

      {crop && (
        <div className="mx-4 mt-3 overflow-hidden rounded-[18px] border border-hair-strong bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL of the student's own page */}
          <img src={crop} alt={`${questionLabel(result.n)} with your writing`} className="block w-full" />
        </div>
      )}

      <dl className="mx-4 mt-3 grid grid-cols-2 gap-2">
        <div className={`rounded-2xl px-3 py-2 ${lost ? "bg-bad-soft" : "bg-accent-soft"}`}>
          <dt className="text-[15px] font-semibold text-ink-2">Your answer</dt>
          <dd className={`font-display text-[18px] font-bold break-words ${lost ? "text-bad-text" : "text-accent-text"}`}>
            {result.studentAnswer || "—"}
          </dd>
        </div>
        <div className="rounded-2xl bg-accent-soft px-3 py-2">
          <dt className="text-[15px] font-semibold text-ink-2">Correct answer</dt>
          <dd className="font-display text-[18px] font-bold break-words text-accent-text">{result.correctAnswer}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 px-4 pt-3 pb-4">
        {lost && result.whyWrong && (
          <section className="rounded-[20px] bg-bad-soft px-4 py-3">
            <h4 className="font-display text-[15px] font-bold text-bad-text">Where the marks went</h4>
            <div className="prose-tutor mt-1 text-[16px] leading-[24px]">
              <MathMarkdown text={result.whyWrong} />
            </div>
          </section>
        )}
        {result.explanation && (
          <section>
            <h4 className="font-display text-[15px] font-bold text-ink-2">How to solve it</h4>
            <div className="prose-tutor mt-1 text-[16px] leading-[24px]">
              <MathMarkdown text={result.explanation} />
            </div>
          </section>
        )}
        {result.tip && (
          <p className="flex items-center gap-2.5 rounded-[20px] bg-sun-soft px-3 py-2.5 text-[16px] leading-[23px]">
            <Prop name="bulb" className="-my-1 size-9" />
            <span>{result.tip}</span>
          </p>
        )}
        {result.by === "demo" && <p className="text-[15px] text-ink-3">Sample feedback. Kaki reads handwriting once it’s connected.</p>}
        {lost && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handOff(`Can you help me understand ${questionLabel(result.n).toLowerCase()}? I answered ${result.studentAnswer || "nothing"} and the answer is ${result.correctAnswer}.`)}
              className="btn-3d h-13 text-[16px]"
            >
              <Prop name="chat" className="size-7" />
              Ask Kaki
            </button>
            <button
              type="button"
              onClick={() => handOff(`Give me one new question like ${questionLabel(result.n).toLowerCase()} to practise, and don't tell me the answer until I try.`)}
              className="btn-3d is-ghost h-13 text-[16px]"
            >
              <RefreshCw className="size-5" strokeWidth={2.75} />
              Try a similar one
            </button>
          </div>
        )}
      </div>
    </motion.article>
  );
}
