"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Otter } from "@/components/otter/otter";
import { QuizRunner, type Grader } from "@/components/quiz/quiz-runner";
import { QuizSkeleton } from "@/components/quiz/quiz-skeleton";
import { MOCK_QUIZ } from "@/lib/quiz/mock";
import { mark, type Reply } from "@/lib/quiz/mark";
import { toPublicQuestion, type PublicQuestion } from "@/lib/quiz/schema";
import { findTopic, type Grade } from "@/lib/syllabus";
import { DURATION, tween } from "@/lib/motion";
import { postJson, errorCode } from "@/lib/fetch-json";
import { applyLesson, type LessonEvents } from "@/lib/game/state";
import type { LessonTally } from "@/lib/game/xp";
import { currentGame, today, updateGame } from "@/components/game/use-game";

interface RunClientProps {
  subject: string;
  topic: string;
  difficulty: string;
  attempt: number;
  /** Questions in the set. */
  count: number;
  demo: boolean;
  /** Set when this run is a stone on the learning path. */
  lesson?: { unitId: string; node: number; jump: boolean; title: string };
  exitHref?: string;
}

interface Loaded {
  quizId: string;
  title: string;
  questions: PublicQuestion[];
}

type State =
  | { status: "loading" }
  | { status: "ready"; quiz: Loaded }
  | { status: "error"; message: string; retryable: boolean };

/** One request per set, even if the page asks twice (React does in development). */
const inFlight = new Map<string, Promise<State>>();

function generate(subject: string, topic: string, difficulty: string, count: number, grade: Grade): Promise<State> {
  const key = `${grade}/${subject}/${topic}/${difficulty}/${count}`;
  const running = inFlight.get(key);
  if (running) return running;
  const started = request(subject, topic, difficulty, count, grade).finally(() => inFlight.delete(key));
  inFlight.set(key, started);
  return started;
}

async function request(subject: string, topic: string, difficulty: string, count: number, grade: Grade): Promise<State> {
  try {
    const quiz = await postJson<Loaded>("/api/quiz/generate", { subject, topic, difficulty, count, grade });
    return { status: "ready", quiz };
  } catch (e) {
    const code = errorCode(e);
    return {
      status: "error",
      message: e instanceof Error ? e.message : "We couldn’t write your questions just now.",
      retryable: code !== "rate_limited" && code !== "bad_request",
    };
  }
}

export function RunClient({ subject, topic, difficulty, attempt, count, demo, lesson, exitHref = "/practice" }: RunClientProps) {
  const title = lesson?.title ?? findTopic(subject, topic)?.name ?? "Practice";
  const retryHref = lesson
    ? `/learn/lesson?unit=${encodeURIComponent(lesson.unitId)}&node=${lesson.node}${lesson.jump ? "&jump=1" : ""}&n=${attempt + 1}`
    : `/practice/run?subject=${subject}&topic=${topic}&difficulty=${difficulty}&n=${attempt + 1}`;

  // Save progress on this device and return what changed, for the celebration screens.
  const complete = (tally: LessonTally): LessonEvents => {
    const { state, events } = applyLesson(
      currentGame(),
      { tally, unitId: lesson?.unitId, node: lesson?.node, jump: lesson?.jump },
      today(),
    );
    updateGame(() => state);
    return events;
  };
  const [state, setState] = useState<State>(() =>
    demo
      ? { status: "ready", quiz: { quizId: "demo", title, questions: MOCK_QUIZ.questions.map(toPublicQuestion) } }
      : { status: "loading" },
  );

  useEffect(() => {
    if (demo) return;
    let alive = true;
    void generate(subject, topic, difficulty, count, currentGame().grade).then((next) => alive && setState(next));
    return () => {
      alive = false;
    };
  }, [demo, subject, topic, difficulty, count]);

  const retry = () => {
    setState({ status: "loading" });
    void generate(subject, topic, difficulty, count, currentGame().grade).then(setState);
  };

  const quizId = state.status === "ready" ? state.quiz.quizId : "";
  const grade: Grader = demo
    ? async (id, response, go) => {
        const q = MOCK_QUIZ.questions.find((x) => x.id === id);
        if (!q) throw new Error("unknown question");
        const marked = mark(q, response);
        return marked.correct || go === 2 ? marked : { correct: false, again: true };
      }
    : (id, response) => postJson<Reply>("/api/quiz/answer", { quizId, questionId: id, response });

  return (
    <AnimatePresence mode="wait" initial={false}>
      {state.status === "loading" && (
        <motion.div key="loading" exit={{ opacity: 0 }} transition={tween(DURATION.base)}>
          <QuizSkeleton />
        </motion.div>
      )}
      {state.status === "error" && (
        <motion.main
          key="error"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={tween(DURATION.base)}
          className="flex min-h-dvh flex-col items-center justify-center gap-2 px-6 pb-16 text-center"
        >
          <Otter pose={state.retryable ? "oops" : "sleep"} className="size-48" />
          <h1 className="text-[28px] font-extrabold">{state.retryable ? "The questions got tangled" : "That’s enough for today"}</h1>
          <p role="alert" className="max-w-[24rem] text-[17px] leading-[26px] text-ink-2">
            {state.message}
          </p>
          <div className="mt-5 flex gap-2.5">
            <Link href={exitHref} className="btn-3d is-ghost h-13 px-6 text-[17px]">
              Go back
            </Link>
            {state.retryable && (
              <button type="button" onClick={retry} className="btn-3d h-13 px-6 text-[17px]">
                Try again
              </button>
            )}
          </div>
        </motion.main>
      )}
      {state.status === "ready" && (
        <motion.div key="ready" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={tween(DURATION.slow)}>
          <QuizRunner title={lesson?.title ?? state.quiz.title} questions={state.quiz.questions} grade={grade} retryHref={retryHref} exitHref={exitHref} demo={demo} onComplete={complete} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
