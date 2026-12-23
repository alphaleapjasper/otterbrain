"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { BOUNCE_IN } from "@/lib/motion";
import { mark, type Marked } from "@/lib/quiz/mark";
import { toPublicQuestion, type Question, type Response } from "@/lib/quiz/schema";
import { play } from "@/lib/sfx";
import { MathMarkdown } from "../math-markdown";
import { Otter } from "../otter/otter";
import { QuestionCard } from "../quiz/question-card";

const QUESTION: Question = {
  kind: "mcq",
  id: "try",
  prompt: "Ali has $\\frac{3}{5}$ as many marbles as Ben. They have 64 marbles altogether. How many marbles does Ben have?",
  options: ["24", "40", "38", "32"],
  answerIndex: 1,
  hint: "Draw it. If Ben is 5 equal units, how many units is Ali? How many units are there altogether?",
  explanation: "Ben is 5 units and Ali is 3 units, so 8 units is 64. One unit is $64 \\div 8 = 8$, and Ben has $5 \\times 8 = 40$ marbles.",
};

/** One real question, working exactly as it does in a lesson. */
export function TryOne() {
  const [draft, setDraft] = useState<Response | null>(null);
  const [missed, setMissed] = useState<Response | null>(null);
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState<Marked | null>(null);
  const check = () => {
    if (!draft) return;
    const marked = mark(QUESTION, draft);
    play(marked.correct ? "correct" : "wrong");
    if (marked.correct || missed) return setResult(marked);
    setMissed(draft);
    setDraft(null);
  };
  const again = () => {
    setResult(null);
    setMissed(null);
    setDraft(null);
    setHint(false);
  };
  return (
    <div className="panel p-5 md:p-8">
      <QuestionCard question={toPublicQuestion(QUESTION)} draft={draft} onDraft={setDraft} verdict={result ? (result.correct ? "right" : "wrong") : null} correctAnswer={result?.correctAnswer ?? null} onSubmit={check} hintOpen={hint} onHint={() => setHint(true)} missedWith={result ? null : missed} />
      <AnimatePresence mode="wait" initial={false}>
        {result ? (
          <motion.div key="done" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={BOUNCE_IN} className={`relative mt-5 rounded-[24px] p-5 pr-28 ${result.correct ? "bg-accent-soft" : "bg-bad-soft"}`} aria-live="polite">
            <p className={`font-display text-[24px] leading-none font-black ${result.correct ? "text-accent-text" : "text-bad-text"}`}>{result.correct ? "Shiok!" : "Not quite"}</p>
            <div className="mt-2 text-[17px] leading-[26px]">
              <MathMarkdown text={result.explanation} />
            </div>
            <Otter pose={result.correct ? "cheer" : "oops"} className="absolute right-1 bottom-0 size-28" />
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/learn" className="btn-3d h-12 px-5 text-[17px]">
                Keep going
              </Link>
              {!result.correct && (
                <button type="button" onClick={again} className="btn-3d is-ghost h-12 px-5 text-[17px]">
                  Try again
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.button key="check" type="button" onClick={check} disabled={!draft} className="btn-3d mt-5 h-14 w-full text-[19px]">
            Check
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
