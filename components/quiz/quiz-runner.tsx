"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { withUnit } from "@/lib/math-text";
import type { PublicQuestion, Response } from "@/lib/quiz/schema";
import { needsAnotherGo, type Marked, type Reply } from "@/lib/quiz/mark";
import { advance, checkRetry, current, record, rescue, startLesson, tally, type LessonFlow } from "@/lib/game/lesson-flow";
import type { LessonEvents } from "@/lib/game/state";
import type { LessonTally } from "@/lib/game/xp";
import { BOUNCE_IN, DURATION, tween } from "@/lib/motion";
import { play } from "@/lib/sfx";
import { LessonProgress } from "../game/lesson-progress";
import { MathMarkdown } from "../math-markdown";
import { Otter } from "../otter/otter";
import { MiniTutor } from "../tutor/mini-tutor";
import { Prop } from "../ui/prop";
import { Sheet } from "../ui/sheet";
import { QuestionCard, type Verdict } from "./question-card";
import { LessonComplete } from "./results";

/** A first miss comes back without the answer, so the student can use the hint and try again. */
export type Grader = (questionId: string, response: Response, go: 1 | 2) => Promise<Reply>;

interface QuizRunnerProps {
  title: string;
  questions: readonly PublicQuestion[];
  grade: Grader;
  retryHref: string;
  exitHref: string;
  /** Sample questions: nothing is saved and Kaki gives sample replies. */
  demo?: boolean;
  /** Called once when the lesson ends; returns what changed for the celebrations. */
  onComplete?: (tally: LessonTally) => LessonEvents;
}

interface Checked {
  verdict: Exclude<Verdict, null>;
  correctAnswer: string;
  explanation: string;
}

const PRAISE = ["Nice one!", "Spot on!", "Shiok!", "You got it!", "Steady!", "Correct!"];
const NUDGE = ["Not quite", "Almost!", "Good try"];

const answerText = (q: PublicQuestion, r: Response | null): string => {
  if (!r) return "";
  if (r.kind === "mcq") return q.kind === "mcq" ? (q.options[r.choice] ?? "") : "";
  return q.kind === "short" ? withUnit(r.text, q.unit) : r.text;
};

export function QuizRunner({ title, questions, grade, retryHref, exitHref, demo = false, onComplete }: QuizRunnerProps) {
  const router = useRouter();
  const [flow, setFlow] = useState<LessonFlow>(() => startLesson(questions.length));
  const [draft, setDraft] = useState<Response | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [firstResults, setFirstResults] = useState<readonly (Marked | undefined)[]>(() => questions.map(() => undefined));
  const [stage, setStage] = useState<"question" | "retry-intro" | "done">("question");
  const [busy, setBusy] = useState(false);
  const [gradeError, setGradeError] = useState(false);
  const [hint, setHint] = useState(false);
  /** The first answer to this question, once it has missed. */
  const [missedWith, setMissedWith] = useState<Response | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [events, setEvents] = useState<LessonEvents | null>(null);

  const step = current(flow);
  const question = questions[step.question];
  const progressDone = Math.min(flow.at + (checked ? 1 : 0), flow.steps.length);
  const canCheck = !busy && !checked && draftReady(draft);

  const check = async () => {
    if (!canCheck || !draft) return;
    setGradeError(false);
    let result: Checked;
    if (step.retry) {
      const known = firstResults[step.question];
      if (!known) return;
      const ok = checkRetry(question, draft, known.correctAnswer);
      result = { verdict: ok ? "right" : "wrong", correctAnswer: known.correctAnswer, explanation: known.explanation };
    } else {
      setBusy(true);
      let reply: Reply;
      try {
        reply = await grade(question.id, draft, missedWith ? 2 : 1);
      } catch {
        setGradeError(true);
        return;
      } finally {
        setBusy(false);
      }
      if (needsAnotherGo(reply)) {
        play("wrong");
        setMissedWith(draft);
        setDraft(null);
        setHint(true);
        setFlow((f) => record(f, false));
        return;
      }
      const marked = reply;
      // Only the first answer counts as right first time.
      setFirstResults((prev) => prev.map((r, i) => (i === step.question ? { ...marked, correct: marked.correct && !missedWith } : r)));
      result = { verdict: marked.correct ? "right" : "wrong", correctAnswer: marked.correctAnswer, explanation: marked.explanation };
    }
    play(result.verdict === "right" ? "correct" : "wrong");
    setChecked(result);
    const right = result.verdict === "right";
    setFlow((f) => (missedWith ? (right ? rescue(f) : f) : record(f, right)));
  };

  const next = () => {
    if (!checked) return;
    const { flow: moved, phase } = advance(flow);
    setFlow(moved);
    setDraft(null);
    setChecked(null);
    setHint(false);
    setMissedWith(null);
    window.scrollTo({ top: 0 });
    if (phase === "retry-intro") setStage("retry-intro");
    else if (phase === "done") {
      if (onComplete) setEvents(onComplete(tally(moved)));
      setStage("done");
    }
  };

  // Keyboard: 1 to 5 picks an option, Enter checks or continues.
  useEffect(() => {
    if (stage === "done" || asking || leaving) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
      const onControl = target?.tagName === "BUTTON" || target?.tagName === "A";
      if (e.key === "Enter") {
        // A focused button already reacts to Enter; options are the exception, so Enter checks.
        if (onControl && target?.getAttribute("role") !== "radio") return;
        if (stage === "retry-intro") setStage("question");
        else if (checked) next();
        else if (!typing) {
          e.preventDefault();
          void check();
        }
        return;
      }
      if (stage === "question" && !typing && !checked && question.kind === "mcq" && /^[1-5]$/.test(e.key)) {
        const choice = Number(e.key) - 1;
        const tried = missedWith?.kind === "mcq" && missedWith.choice === choice;
        if (choice < question.options.length && !tried) setDraft({ kind: "mcq", choice });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (stage === "done") {
    return (
      <LessonComplete
        title={title}
        tally={tally(flow)}
        questions={questions}
        results={firstResults.filter((r): r is Marked => Boolean(r))}
        continueHref={exitHref}
        retryHref={retryHref}
        comesBack={!demo}
        events={events}
      />
    );
  }

  const answered = flow.first.filter((r) => r !== undefined).length;
  const missedCount = flow.steps.filter((s) => s.retry).length;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[760px] flex-col px-5 md:px-8">
      <header className="sticky top-0 z-10 -mx-5 flex items-center gap-4 bg-page px-4 pt-[max(18px,env(safe-area-inset-top))] pb-5 md:-mx-8 md:px-8 md:pt-8">
        <button type="button" onClick={() => (answered > 0 ? setLeaving(true) : router.push(exitHref))} aria-label="Leave lesson" className="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-raised hover:text-ink">
          <X className="size-7" strokeWidth={2.75} />
        </button>
        <LessonProgress done={progressDone} total={flow.steps.length} />
      </header>

      <AnimatePresence mode="wait" initial={false}>
        {stage === "retry-intro" ? (
          <motion.section key="retry-intro" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={BOUNCE_IN} className="flex flex-1 flex-col items-center justify-center gap-3 pb-44 text-center">
            <Otter pose="teach" className="size-52" />
            <h1 className="text-[32px] leading-tight font-extrabold">Let’s fix the tricky ones</h1>
            <p className="max-w-[23rem] text-[18px] leading-[27px] text-ink-2">
              {missedCount === 1 ? "One question" : `${missedCount} questions`} to try again. You’ve seen the working, so lock it in.
            </p>
          </motion.section>
        ) : (
          <motion.section key={`${flow.at}`} initial={{ opacity: 0, x: 36 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -36 }} transition={tween(DURATION.slow)} className={`flex-1 pt-3 md:pt-8 ${checked ? "pb-96" : "pb-44"}`}>
            {step.retry && (
              <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-flame-soft px-3.5 py-1.5 font-display text-[15px] font-bold text-flame-text">
                <RotateCcw className="size-4" strokeWidth={3} />
                Second go
              </p>
            )}
            <QuestionCard question={question} draft={draft} onDraft={setDraft} verdict={checked?.verdict ?? null} correctAnswer={checked?.correctAnswer ?? null} onSubmit={() => void check()} hintOpen={hint} onHint={() => setHint(true)} missedWith={checked ? null : missedWith} />
            {gradeError && (
              <p role="alert" className="mt-4 text-[16px] font-semibold text-bad-text">
                We couldn’t check that answer. Try again.
              </p>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <FooterBar
        stage={stage}
        checked={checked}
        comesBack={!demo && !step.retry}
        secondGo={missedWith !== null}
        canCheck={canCheck}
        busy={busy}
        praise={PRAISE[flow.at % PRAISE.length]}
        nudge={NUDGE[flow.at % NUDGE.length]}
        onCheck={() => void check()}
        onNext={next}
        onStartRetry={() => setStage("question")}
        onAsk={() => setAsking(true)}
      />
      <Sheet open={leaving} onClose={() => setLeaving(false)} title="Leave this lesson?">
        <div className="flex flex-col items-center gap-2 pb-2 text-center">
          <Otter pose="oops" className="size-36" />
          <p className="text-[18px] leading-[27px] text-ink-2">
            You’re {answered} of {questions.length} in. Leave now and this lesson starts over next time.
          </p>
          <div className="mt-3 grid w-full grid-cols-2 gap-2.5">
            <button type="button" onClick={() => router.push(exitHref)} className="btn-3d is-ghost h-13 text-[17px]">
              Leave
            </button>
            <button type="button" onClick={() => setLeaving(false)} className="btn-3d h-13 text-[17px]">
              Keep going
            </button>
          </div>
        </div>
      </Sheet>
      <MiniTutor
        open={asking}
        onClose={() => setAsking(false)}
        demo={demo}
        opening={`I'm doing this question:\n\n${question.prompt}\n\nI answered ${answerText(question, draft) || "nothing"}. The answer is ${checked?.correctAnswer ?? ""}. Help me see where I went wrong.`}
      />
    </main>
  );
}

function draftReady(draft: Response | null): boolean {
  if (!draft) return false;
  return draft.kind === "mcq" || draft.text.trim().length > 0;
}

interface FooterBarProps {
  stage: "question" | "retry-intro";
  checked: Checked | null;
  /** This miss will turn up again in a review. */
  comesBack: boolean;
  /** The hint has been used and this is the next try. */
  secondGo: boolean;
  canCheck: boolean;
  busy: boolean;
  praise: string;
  nudge: string;
  onCheck: () => void;
  onNext: () => void;
  onStartRetry: () => void;
  onAsk: () => void;
}

function FooterBar({ stage, checked, comesBack, secondGo, canCheck, busy, praise, nudge, onCheck, onNext, onStartRetry, onAsk }: FooterBarProps) {
  const right = checked?.verdict === "right";
  const wide = "h-15 w-full text-[20px] md:w-60";
  return (
    <div className="fixed inset-x-0 bottom-0 z-20">
      <AnimatePresence initial={false}>
        {checked && (
          <motion.div key="feedback" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={BOUNCE_IN} aria-live="assertive" className={`absolute inset-x-0 bottom-0 rounded-t-[32px] ${right ? "bg-accent-soft" : "bg-bad-soft"}`}>
            <div className="mx-auto max-w-[760px] px-5 pt-6 pb-[calc(104px+env(safe-area-inset-bottom))] md:px-8">
              <div className="relative flex items-center gap-3">
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${right ? "bg-accent text-accent-ink" : "bg-bad text-bad-ink"}`}>
                  {right ? <Check className="size-6" strokeWidth={3.5} /> : <X className="size-6" strokeWidth={3.5} />}
                </span>
                <p className={`font-display text-[28px] leading-none font-black ${right ? "text-accent-text" : "text-bad-text"}`}>{right ? (secondGo ? "Got it!" : praise) : nudge}</p>
                <Otter pose={right ? "cheer" : "oops"} className="absolute right-0 -bottom-1 size-28 md:size-32" />
              </div>
              {!right && (
                <div className="mt-3 pr-28 font-display text-[19px] font-bold text-bad-text [&_.prose-tutor]:inline [&_p]:inline">
                  Answer: <MathMarkdown text={checked.correctAnswer} />
                </div>
              )}
              <div className="mt-3 max-h-[26vh] overflow-y-auto text-[17px] leading-[27px] text-ink">
                <MathMarkdown text={checked.explanation} />
              </div>
              {!right && (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button type="button" onClick={onAsk} className="flex h-11 items-center gap-2 rounded-full bg-card pr-4 pl-2 font-display text-[16px] font-bold shadow-sm">
                    <Prop name="chat" className="size-8" />
                    Ask Kaki why
                  </button>
                  {comesBack && (
                    <span className="flex items-center gap-1.5 text-[15px] font-semibold text-ink-2">
                      <Prop name="fish" className="size-7" />
                      It swims back tomorrow
                    </span>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`relative px-5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] md:px-0 ${checked ? "" : "bg-page"}`}>
        <div className="mx-auto flex max-w-[760px] justify-end md:px-8">
          {stage === "retry-intro" ? (
            <button type="button" onClick={onStartRetry} className={`btn-3d ${wide}`}>
              Let’s go
            </button>
          ) : checked ? (
            <button type="button" onClick={onNext} autoFocus className={`btn-3d ${wide} ${right ? "is-good" : "is-bad"}`}>
              Continue
            </button>
          ) : (
            <button type="button" onClick={onCheck} disabled={!canCheck} className={`btn-3d ${wide}`}>
              {busy ? "Checking…" : "Check"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
