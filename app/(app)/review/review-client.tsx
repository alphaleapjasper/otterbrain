"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CelebrationFlow, celebrationsFor } from "@/components/game/celebrations";
import { Confetti } from "@/components/game/confetti";
import { currentGame, today, updateGame, useGame } from "@/components/game/use-game";
import { MathMarkdown } from "@/components/math-markdown";
import { Otter } from "@/components/otter/otter";
import { QuestionCard } from "@/components/quiz/question-card";
import { QuizSkeleton } from "@/components/quiz/quiz-skeleton";
import { Tally } from "@/components/quiz/results";
import { CountUp } from "@/components/ui/count-up";
import { Prop, type PropName } from "@/components/ui/prop";
import { applyReview, type ReviewEvents } from "@/lib/game/state";
import { postJson } from "@/lib/fetch-json";
import { BOUNCE_IN, DURATION, POP, tween } from "@/lib/motion";
import type { Marked } from "@/lib/quiz/mark";
import type { PublicQuestion, Response } from "@/lib/quiz/schema";
import { play } from "@/lib/sfx";
import { findTopic } from "@/lib/syllabus";

interface Item {
  question: PublicQuestion;
  subject: string;
  topic: string;
}
type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; items: Item[] };

const FISH: Record<string, PropName> = { maths: "fish", science: "fish-green", english: "fish-blue" };

/** Second catch: the questions that got away, one more time. */
export function ReviewClient({ live }: { live: boolean }) {
  const [load, setLoad] = useState<Load>(live ? { status: "loading" } : { status: "ready", items: [] });
  const fetchItems = useCallback(
    () =>
      postJson<{ items: Item[] }>("/api/review", {})
        .then(({ items }) => setLoad({ status: "ready", items }))
        .catch((e: unknown) => setLoad({ status: "error", message: e instanceof Error ? e.message : "We couldn’t load your questions." })),
    [],
  );
  useEffect(() => {
    if (live) void fetchItems();
  }, [fetchItems, live]);

  if (load.status === "loading") return <QuizSkeleton label="Looking for the ones that got away" />;
  if (load.status === "error") {
    return (
      <Message pose="oops" title="The net came up empty" text={load.message}>
        <button type="button" onClick={() => { setLoad({ status: "loading" }); void fetchItems(); }} className="btn-3d h-13 px-6 text-[17px]">
          Try again
        </button>
      </Message>
    );
  }
  if (load.items.length === 0) {
    return <Message pose="proud" title="Nothing to catch right now" text="When you miss a question in a lesson, it swims back here a day later. Then after 3 days, 7 and 16, until you’ve got it for good." />;
  }
  return <Session items={load.items} />;
}

function Message({ pose, title, text, children }: { pose: "oops" | "proud"; title: string; text: string; children?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 px-6 pb-16 text-center">
      <Otter pose={pose} priority className="size-52" />
      <h1 className="text-[30px] font-extrabold">{title}</h1>
      <p className="max-w-[26rem] text-[17px] leading-[27px] text-ink-2">{text}</p>
      <div className="mt-5 flex gap-2.5">
        <Link href="/learn" className={`btn-3d h-13 px-6 text-[17px] ${children ? "is-ghost" : ""}`}>
          Back to the river
        </Link>
        {children}
      </div>
    </main>
  );
}

function Session({ items }: { items: readonly Item[] }) {
  const router = useRouter();
  const { state } = useGame();
  const [at, setAt] = useState(0);
  const [draft, setDraft] = useState<Response | null>(null);
  const [marks, setMarks] = useState<readonly Marked[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hint, setHint] = useState(false);
  const [events, setEvents] = useState<ReviewEvents | null>(null);
  const [celebrating, setCelebrating] = useState(false);

  const item = items[at];
  const result = marks[at] as Marked | undefined;
  const caught = marks.filter((m) => m.correct).length;
  const ready = draft !== null && (draft.kind === "mcq" || draft.text.trim() !== "");

  const check = async () => {
    if (!draft || !ready || busy || result) return;
    setBusy(true);
    setFailed(false);
    try {
      const marked = await postJson<Marked>("/api/review/answer", { itemId: item.question.id, response: draft });
      play(marked.correct ? "correct" : "wrong");
      setMarks((m) => [...m, marked]);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const next = () => {
    if (at + 1 < items.length) {
      setAt(at + 1);
      setDraft(null);
      setHint(false);
      return;
    }
    const applied = applyReview(currentGame(), { caught, total: items.length }, today());
    updateGame(() => applied.state);
    setEvents(applied.events);
    play("complete");
  };

  if (celebrating && events) return <CelebrationFlow queue={celebrationsFor(events, today())} onDone={() => router.push("/learn")} />;
  if (events) {
    const queue = celebrationsFor(events, today());
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[620px] flex-col items-center px-5 pt-10 pb-36 text-center">
        <Confetti />
        <Otter pose="cheer" accessory={state.outfit} priority className="size-64" />
        <h1 className="text-[40px] leading-none font-black md:text-[48px]">{caught === items.length ? "Caught them all!" : caught === 0 ? "They were quick today" : `Caught ${caught} of ${items.length}`}</h1>
        <p className="mt-3 max-w-[24rem] text-[18px] leading-[27px] text-ink-2">{caught === items.length ? "They come back less often from here." : "The ones that got away swim back tomorrow."}</p>
        <dl className="mt-7 grid w-full max-w-[380px] grid-cols-2 gap-2.5">
          <Tally index={0} prop="fish" label="Caught">
            <CountUp to={caught} />
          </Tally>
          <Tally index={1} prop="bolt" label="XP">
            <CountUp to={events.xp} prefix="+" />
          </Tally>
        </dl>
        <div className="fixed inset-x-0 bottom-0 bg-page px-5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          <button type="button" autoFocus onClick={() => (queue.length ? setCelebrating(true) : router.push("/learn"))} className="btn-3d mx-auto flex h-15 w-full max-w-[620px] text-[20px]">
            Continue
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[760px] flex-col px-5 md:px-8">
      <header className="flex items-center gap-3 pt-[max(18px,env(safe-area-inset-top))] pb-4 md:pt-8">
        <Link href="/learn" aria-label="Leave review" className="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-raised hover:text-ink">
          <X className="size-7" strokeWidth={2.75} />
        </Link>
        {/* One fish per question: coloured once caught, grey if it got away again. */}
        <ol className="flex flex-1 flex-wrap items-center gap-1" aria-label={`Question ${at + 1} of ${items.length}`}>
          {items.map((it, i) => (
            <motion.li key={it.question.id} animate={{ scale: i === at ? 1.15 : 1, y: marks[i]?.correct ? [0, -10, 0] : 0 }} transition={POP} className="size-9">
              <Prop name={FISH[it.subject] ?? "fish"} dim={!marks[i]?.correct && i !== at} className="size-full" />
            </motion.li>
          ))}
        </ol>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.section key={item.question.id} initial={{ opacity: 0, x: 36 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -36 }} transition={tween(DURATION.slow)} className={`flex-1 pt-3 md:pt-6 ${result ? "pb-80" : "pb-44"}`}>
          <p className="mb-4 font-display text-[16px] font-bold text-ink-2">{findTopic(item.subject, item.topic)?.name}</p>
          <QuestionCard question={item.question} draft={draft} onDraft={setDraft} verdict={result ? (result.correct ? "right" : "wrong") : null} correctAnswer={result?.correctAnswer ?? null} onSubmit={() => void check()} hintOpen={hint} onHint={() => setHint(true)} />
          {failed && (
            <p role="alert" className="mt-4 text-[16px] font-semibold text-bad-text">
              We couldn’t check that answer. Try again.
            </p>
          )}
        </motion.section>
      </AnimatePresence>

      <div className="fixed inset-x-0 bottom-0 z-20">
        <AnimatePresence initial={false}>
          {result && (
            <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={BOUNCE_IN} aria-live="assertive" className={`absolute inset-x-0 bottom-0 rounded-t-[32px] ${result.correct ? "bg-accent-soft" : "bg-bad-soft"}`}>
              <div className="mx-auto max-w-[760px] px-5 pt-6 pb-[calc(104px+env(safe-area-inset-bottom))] md:px-8">
                <p className={`flex items-center gap-3 font-display text-[28px] leading-none font-black ${result.correct ? "text-accent-text" : "text-bad-text"}`}>
                  <span className={`flex size-11 items-center justify-center rounded-full ${result.correct ? "bg-accent text-accent-ink" : "bg-bad text-bad-ink"}`}>{result.correct ? <Check className="size-6" strokeWidth={3.5} /> : <X className="size-6" strokeWidth={3.5} />}</span>
                  {result.correct ? "Caught it!" : "It slipped away"}
                </p>
                {!result.correct && (
                  <div className="mt-3 font-display text-[19px] font-bold text-bad-text [&_.prose-tutor]:inline [&_p]:inline">
                    Answer: <MathMarkdown text={result.correctAnswer} />
                  </div>
                )}
                <div className="mt-3 max-h-[26vh] overflow-y-auto text-[17px] leading-[27px]">
                  <MathMarkdown text={result.explanation} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className={`relative px-5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] md:px-0 ${result ? "" : "bg-page"}`}>
          <div className="mx-auto flex max-w-[760px] justify-end md:px-8">
            {result ? (
              <button key="next" type="button" onClick={next} autoFocus className={`btn-3d h-15 w-full text-[20px] md:w-60 ${result.correct ? "is-good" : "is-bad"}`}>
                Continue
              </button>
            ) : (
              <button key="check" type="button" onClick={() => void check()} disabled={!ready || busy} className="btn-3d h-15 w-full text-[20px] md:w-60">
                {busy ? "Checking…" : "Check"}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
