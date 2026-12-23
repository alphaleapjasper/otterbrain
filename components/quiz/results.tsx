"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Check, ChevronDown, Share2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LessonEvents } from "@/lib/game/state";
import { lessonReward, type LessonTally } from "@/lib/game/xp";
import { POP } from "@/lib/motion";
import type { Marked } from "@/lib/quiz/mark";
import type { PublicQuestion } from "@/lib/quiz/schema";
import { play } from "@/lib/sfx";
import { CelebrationFlow, celebrationsFor } from "../game/celebrations";
import { Confetti } from "../game/confetti";
import { today, useGame } from "../game/use-game";
import { MathMarkdown } from "../math-markdown";
import { Otter } from "../otter/otter";
import { CountUp } from "../ui/count-up";
import { Prop, type PropName } from "../ui/prop";

interface LessonCompleteProps {
  title: string;
  tally: LessonTally;
  questions: readonly PublicQuestion[];
  results: readonly Marked[];
  continueHref: string;
  retryHref: string;
  /** Missed questions were saved for a second catch. */
  comesBack: boolean;
  events?: LessonEvents | null;
}

export function LessonComplete({ title, tally, questions, results, continueHref, retryHref, comesBack, events }: LessonCompleteProps) {
  const reward = events?.reward ?? lessonReward(tally);
  const router = useRouter();
  const { state } = useGame();
  const [queue] = useState(() => celebrationsFor(events, today()));
  const [celebrating, setCelebrating] = useState(false);
  const [review, setReview] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const missed = tally.total - tally.firstTry;
  const test = events?.test ?? null;
  const failed = test !== null && !test.passed;

  useEffect(() => play("complete"), []);

  const leave = () => router.push(continueHref);
  if (celebrating) return <CelebrationFlow queue={queue} onDone={leave} />;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[620px] flex-col px-5 pt-8 pb-[calc(130px+env(safe-area-inset-bottom))] md:pt-12">
      <div ref={cardRef} className="relative flex flex-col items-center bg-page pb-4 text-center">
        {!failed && <Confetti />}
        <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={POP}>
          <Otter pose={failed ? "teach" : "cheer"} accessory={state.outfit} priority className="size-60 md:size-72" />
        </motion.div>
        <motion.h1 initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...POP, delay: 0.15 }} className="-mt-1 text-[42px] leading-none font-black md:text-[52px]">
          {failed ? (test.needed - tally.firstTry <= 2 ? "So close" : "Not yet") : test ? (test.jump ? "You jumped ahead!" : "Checkpoint passed!") : reward.perfect ? "Clean catch!" : "Lesson done!"}
        </motion.h1>
        <p className="mt-2 max-w-[24rem] text-[18px] leading-[26px] text-ink-2">{failed ? `${tally.firstTry} right first time. ${test.needed} ${test.jump ? "opens this unit" : "passes the checkpoint"}, so have another go when you’re ready.` : title}</p>

        <dl className="mt-7 grid w-full grid-cols-3 gap-2.5">
          <Tally index={0} prop="bolt" label="XP">
            <CountUp to={reward.xp} prefix="+" />
          </Tally>
          <Tally index={1} prop="target" label="First try">
            {tally.firstTry}/{tally.total}
          </Tally>
          <Tally index={2} prop="shell" label="Shells">
            <CountUp to={reward.shells} prefix="+" />
          </Tally>
        </dl>
      </div>

      {comesBack && missed > 0 && (
        <p className="mt-1 flex items-center gap-3 rounded-[22px] bg-sky-soft p-3 pr-5 text-[16px] leading-[23px]">
          <Prop name="fish" className="size-12" />
          <span>
            <strong className="font-bold">{missed === 1 ? "1 question got away." : `${missed} questions got away.`}</strong> {missed === 1 ? "It swims" : "They swim"} back tomorrow for another go.
          </span>
        </p>
      )}

      <div className="mt-4 flex gap-2.5">
        <button type="button" onClick={() => setReview((v) => !v)} aria-expanded={review} className="btn-3d is-ghost h-13 flex-1 text-[17px]">
          Look over answers
          <ChevronDown className={`size-5 transition-transform ${review ? "rotate-180" : ""}`} strokeWidth={3} />
        </button>
        <ShareButton target={cardRef} filename={`${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-kaki.png`} />
      </div>

      {review && (
        <ol className="mt-4 flex flex-col gap-2">
          {results.map((r, i) => (
            <li key={questions[i]?.id ?? i}>
              <details className="group panel">
                <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${r.correct ? "bg-accent text-accent-ink" : "bg-bad text-bad-ink"}`} aria-label={r.correct ? "Right first time" : "Missed first time"}>
                    {r.correct ? <Check className="size-4.5" strokeWidth={3.5} /> : <X className="size-4.5" strokeWidth={3.5} />}
                  </span>
                  <span className="min-w-0 flex-1 text-[16px] [&_.prose-tutor>*]:m-0 [&_p]:line-clamp-1 group-open:[&_p]:line-clamp-none">
                    <MathMarkdown text={questions[i]?.prompt ?? ""} />
                  </span>
                </summary>
                <div className="px-4 pb-4 pl-[60px] text-[16px] leading-[25px] text-ink-2">
                  <MathMarkdown text={`**Answer:** ${r.correctAnswer}\n\n${r.explanation}`} />
                </div>
              </details>
            </li>
          ))}
        </ol>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 bg-page px-5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-[620px] gap-2.5">
          <Link href={retryHref} className="btn-3d is-ghost h-15 flex-1 text-[18px]">
            {failed ? "Try again" : "New set"}
          </Link>
          <button type="button" onClick={() => (queue.length ? setCelebrating(true) : leave())} className="btn-3d h-15 flex-[2] text-[20px]">
            Continue
          </button>
        </div>
      </div>
    </main>
  );
}

export function Tally({ index, prop, label, children }: { index: number; prop: PropName; label: string; children: ReactNode }) {
  return (
    <motion.div initial={{ y: 24, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ ...POP, delay: 0.3 + index * 0.12 }} onAnimationComplete={() => play("reward")} className="panel flex flex-col items-center px-2 pt-3 pb-3.5">
      <Prop name={prop} className="size-12" />
      <dd className="mt-1 font-display text-[28px] leading-none font-black tabular-nums md:text-[32px]">{children}</dd>
      <dt className="mt-1.5 text-[14px] font-semibold text-ink-2">{label}</dt>
    </motion.div>
  );
}

function ShareButton({ target, filename }: { target: React.RefObject<HTMLDivElement | null>; filename: string }) {
  const [state, setState] = useState<"idle" | "working" | "error">("idle");
  const share = async () => {
    if (!target.current) return;
    setState("working");
    try {
      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(target.current, { pixelRatio: 2, backgroundColor: getComputedStyle(document.body).backgroundColor });
      if (!blob) throw new Error("empty image");
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      }
      setState("idle");
    } catch (e) {
      setState(e instanceof DOMException && e.name === "AbortError" ? "idle" : "error");
    }
  };
  return (
    <button type="button" onClick={share} disabled={state === "working"} aria-label={state === "error" ? "Couldn't make the picture. Try again" : "Share as a picture"} className="btn-3d is-ghost size-13 shrink-0">
      <Share2 className="size-5" strokeWidth={2.75} />
    </button>
  );
}
