"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { useState } from "react";
import { AL_BANDS, alFor, canBand, nextBand } from "@/lib/al";
import type { SavedPaper } from "@/lib/data/papers";
import type { MarkResult } from "@/lib/papers/marking";
import type { PublicPaper } from "@/lib/papers/schema";
import { BOUNCE_IN, POP } from "@/lib/motion";
import { today } from "../game/use-game";
import { CelebrationFlow, celebrationsFor } from "../game/celebrations";
import { Confetti } from "../game/confetti";
import { SUBJECT_STYLE } from "../game/subject-icon";
import { Otter } from "../otter/otter";
import { CountUp } from "../ui/count-up";
import { Prop } from "../ui/prop";
import { PenCircle } from "./score-ring";
import { ReviewGrid } from "./review-grid";
import { formatClock } from "./use-attempt";
import { useMarking } from "./use-marking";

type Filter = "fix" | "all" | "right";

interface MarkingViewProps {
  paper: PublicPaper;
  attemptId: string;
  /** Marks from the account, for a paper done on another device. */
  saved: SavedPaper | null;
}

export function MarkingView({ paper, attemptId, saved }: MarkingViewProps) {
  const router = useRouter();
  const { attempt, phase, message, events, retry, reopen } = useMarking(paper, attemptId, saved);
  const [celebrated, setCelebrated] = useState(false);
  const [filter, setFilter] = useState<Filter>("fix");
  const queue = celebrationsFor(events, today());

  const title = `${paper.school} · ${paper.exam} ${paper.year}`;
  const results = paper.questions.map((q) => attempt?.results[q.n]).filter((r): r is MarkResult => Boolean(r));
  const marked = results.length;
  const attempted = results.filter((r) => r.verdict !== "blank").length;
  const total = paper.questions.length;

  if (phase === "missing") {
    return (
      <Centered>
        <Otter pose="oops" className="size-44" />
        <h1 className="text-[28px] font-extrabold">We can’t find this attempt</h1>
        <p className="text-ink-2">It may have been done with a different account.</p>
        <Link href="/papers" className="btn-3d mt-2 h-12 px-6 text-[17px]">
          Back to papers
        </Link>
      </Centered>
    );
  }

  if (phase === "limit") {
    return (
      <Centered>
        <Otter pose="sleep" className="size-44" />
        <h1 className="text-[28px] font-extrabold">Kaki needs a rest</h1>
        <p className="max-w-sm text-ink-2">{message} Your answers are saved.</p>
        <button
          type="button"
          onClick={() => {
            reopen();
            router.push(`/papers/${paper.id}?attempt=${attemptId}`);
          }}
          className="btn-3d mt-2 h-12 px-6 text-[17px]"
        >
          Back to my paper
        </button>
      </Centered>
    );
  }

  // Celebrations play once, straight after marking finishes.
  if (phase === "done" && !celebrated && queue.length > 0) return <CelebrationFlow queue={queue} onDone={() => setCelebrated(true)} />;

  const fix = results.filter((r) => r.marksAwarded < r.marks);
  const right = results.filter((r) => r.marksAwarded >= r.marks);
  const shown = filter === "fix" ? fix : filter === "right" ? right : results;
  const score = attempt?.score;
  const style = SUBJECT_STYLE[paper.subject];

  return (
    <main className="mx-auto w-full max-w-[1080px] px-5 pt-5 pb-16 md:px-10 md:pt-9">
      <Link href="/papers" className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-display text-[16px] font-bold text-ink-2 hover:bg-raised">
        <ArrowLeft className="size-5" strokeWidth={3} /> Papers
      </Link>

      {phase !== "done" ? (
        <section className="panel mt-3 flex flex-col items-center px-6 py-9 text-center" aria-live="polite">
          <ProgressRing value={total ? marked / total : 0}>
            <Otter pose="mark" priority className="size-36" />
          </ProgressRing>
          <h1 className="mt-5 text-[28px] leading-tight font-extrabold md:text-[34px]">{phase === "stuck" ? "Marking paused" : "Kaki is marking your paper"}</h1>
          <p className="mt-1 max-w-[30rem] text-[17px] text-ink-2 tabular-nums">{phase === "stuck" ? message : `${marked} of ${total} questions marked`}</p>
          {phase === "stuck" && (
            <button type="button" onClick={() => void retry()} className="btn-3d mt-5 h-13 px-6 text-[17px]">
              <RotateCcw className="size-5" strokeWidth={3} /> Try again
            </button>
          )}
        </section>
      ) : (
        score && (
          <section className="panel relative mt-3 overflow-hidden px-5 py-7 md:px-9 md:py-9">
            {score.percent >= 75 && <Confetti />}
            <div className="grid items-center gap-x-10 gap-y-7 md:grid-cols-[auto_1fr]">
              <div className="flex items-center gap-3">
                <Otter pose={score.percent >= 75 ? "cheer" : "proud"} priority className="size-32 shrink-0 md:size-44" />
                <h1>
                  <PenCircle delay={0.9} className="h-24 px-7 text-[46px] leading-none md:h-28 md:text-[56px]">
                    <CountUp to={score.awarded} />
                    <span className="text-[0.55em]">/{score.total}</span>
                  </PenCircle>
                  <span className="sr-only"> marks</span>
                </h1>
              </div>
              <div className="min-w-0">
                <p className="text-[16px] font-semibold text-ink-2">{title}</p>
                {canBand(attempted, total) ? <Band awarded={score.awarded} total={score.total} /> : <p className="mt-2 max-w-[26rem] text-[18px] leading-[27px]">You tried {attempted} of {total} questions. Try at least half of a paper to see its Achievement Level.</p>}
                <div className="mt-4 flex flex-wrap gap-2 font-display text-[16px] font-bold">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-raised py-1 pr-4 pl-1.5 tabular-nums">
                    <Prop name="timer" className="size-8" /> {formatClock(attempt?.elapsedMs ?? 0)}
                  </span>
                  {events && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-soft py-1 pr-4 pl-1.5 tabular-nums">
                      <Prop name="bolt" className="size-8" /> +{events.xp} XP
                    </span>
                  )}
                </div>
              </div>
            </div>
            {score.bySection.length > 0 && (
              <ul className="mt-8 grid gap-x-10 gap-y-4 md:grid-cols-2">
                {score.bySection.map((s) => (
                  <li key={s.title}>
                    <div className="flex justify-between gap-3 text-[16px] font-semibold">
                      <span>{s.title}</span>
                      <span className="tabular-nums">
                        {s.awarded}/{s.total}
                      </span>
                    </div>
                    <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-raised">
                      <motion.div className="h-full rounded-full" style={{ background: style.fill }} initial={{ width: 0 }} animate={{ width: `${s.total ? (s.awarded / s.total) * 100 : 0}%` }} transition={{ ...BOUNCE_IN, delay: 0.4 }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      )}

      {results.length > 0 && (
        <>
          <h2 className="mt-8 text-[28px] font-extrabold">{phase === "done" ? "Your answers" : "Marked so far"}</h2>
          {phase === "done" && Object.keys(attempt?.crops ?? {}).length === 0 && <p className="mt-1 text-[16px] text-ink-2">The handwriting stays on the device this paper was done on.</p>}
          <div className="mt-3 grid max-w-[460px] grid-cols-3 rounded-full bg-card p-1 shadow-card" role="tablist" aria-label="Show">
            {(
              [
                ["fix", `To fix (${fix.length})`],
                ["all", `All (${results.length})`],
                ["right", `Right (${right.length})`],
              ] as const
            ).map(([f, label]) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className="relative h-11 rounded-full font-display text-[15px] font-bold text-ink-2 aria-selected:text-ink"
              >
                {filter === f && <motion.span layoutId="review-filter" transition={POP} className="absolute inset-0 rounded-full bg-sun-soft" />}
                <span className="relative tabular-nums">{label}</span>
              </button>
            ))}
          </div>
          <div className="mt-4">
            <ReviewGrid key={filter} results={shown} crops={attempt?.crops ?? {}} />
            {shown.length === 0 && (
              <p className="panel px-6 py-9 text-center font-display text-[18px] font-bold text-ink-2">
                {filter === "fix" ? "Nothing to fix here. Brilliant!" : "None yet."}
              </p>
            )}
          </div>
        </>
      )}

      {phase === "done" && (
        <div className="mt-9 grid max-w-[520px] grid-cols-2 gap-3">
          <Link href="/papers" className="btn-3d is-ghost h-13 text-[17px]">
            More papers
          </Link>
          <Link href={`/papers/${paper.id}`} className="btn-3d h-13 text-[17px]">
            Redo this paper
          </Link>
        </div>
      )}
    </main>
  );
}

/** Where these marks would fall in the PSLE's Achievement Levels, and how far the next one is. */
function Band({ awarded, total }: { awarded: number; total: number }) {
  const al = alFor((awarded / total) * 100);
  const next = nextBand(awarded, total);
  return (
    <div className="mt-2">
      <p className="font-display text-[34px] leading-none font-black md:text-[42px]">AL{al}</p>
      <ol className="mt-3 flex max-w-[380px] gap-1" aria-hidden="true">
        {[...AL_BANDS].reverse().map((b) => (
          <li key={b.al} className={`flex h-8 flex-1 items-center justify-center rounded-[10px] font-display text-[15px] font-extrabold ${b.al === al ? "scale-110 bg-sun text-sun-ink" : b.al > al ? "bg-sun-soft text-ink-2" : "bg-raised text-ink-3"}`}>
            {b.al}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[16px] leading-[24px] text-ink-2">
        {next ? `${next.marks} more ${next.marks === 1 ? "mark" : "marks"} on this paper would be AL${next.al}.` : "The top band. Keep it there."} One paper is a guide, not a forecast.
      </p>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 px-6 text-center">{children}</main>;
}

function ProgressRing({ value, children }: { value: number; children: React.ReactNode }) {
  const r = 70;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative flex size-48 items-center justify-center">
      <svg viewBox="0 0 160 160" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--raised)" strokeWidth="12" />
        <motion.circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="var(--sun)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - value) }}
          transition={BOUNCE_IN}
        />
      </svg>
      {children}
    </div>
  );
}
