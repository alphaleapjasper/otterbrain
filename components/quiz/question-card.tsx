"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, X } from "lucide-react";
import { isMoney, withUnit } from "@/lib/math-text";
import type { PublicQuestion, Response } from "@/lib/quiz/schema";
import { POP, SHAKE, SHAKE_X } from "@/lib/motion";
import { play } from "@/lib/sfx";
import { MathMarkdown } from "../math-markdown";
import { Prop } from "../ui/prop";

export type Verdict = "right" | "wrong" | null;

interface QuestionCardProps {
  question: PublicQuestion;
  draft: Response | null;
  onDraft: (response: Response) => void;
  /** Set once the answer has been checked. */
  verdict: Verdict;
  /** The right option's text, shown after a wrong answer. */
  correctAnswer: string | null;
  onSubmit: () => void;
  hintOpen: boolean;
  onHint: () => void;
  /** The first answer, when this is a second go at the question. */
  missedWith?: Response | null;
}

export function QuestionCard({ question, draft, onDraft, verdict, correctAnswer, onSubmit, hintOpen, onHint, missedWith = null }: QuestionCardProps) {
  return (
    <div className="flex flex-col gap-7">
      <div className="text-[21px] leading-[32px] font-semibold md:text-[25px] md:leading-[38px]">
        <MathMarkdown text={question.prompt} />
      </div>

      {question.kind === "mcq" ? (
        <McqOptions tried={missedWith?.kind === "mcq" ? missedWith.choice : null} options={question.options} chosen={draft?.kind === "mcq" ? draft.choice : null} verdict={verdict} correctAnswer={correctAnswer} onChoose={(choice) => onDraft({ kind: "mcq", choice })} />
      ) : (
        <ShortAnswer unit={question.unit} value={draft?.kind === "short" ? draft.text : ""} verdict={verdict} onChange={(text) => onDraft({ kind: "short", text })} onSubmit={onSubmit} />
      )}

      {missedWith && verdict === null ? (
        <motion.div initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={POP} role="status" className="flex items-start gap-3 rounded-[24px] bg-sun-soft p-4 pr-5">
          <Prop name="bulb" className="-mt-0.5 size-12" />
          <div className="min-w-0 text-[17px] leading-[26px]">
            <p className="font-display text-[20px] leading-tight font-extrabold">{missedWith.kind === "short" ? `Not ${withUnit(missedWith.text.trim(), question.kind === "short" ? question.unit : undefined)}. Try once more` : "Not that one. Try once more"}</p>
            <div className="mt-1">
              <MathMarkdown text={question.hint ?? "Read the question again and check each step before you answer."} />
            </div>
          </div>
        </motion.div>
      ) : question.hint && verdict === null && (
        <AnimatePresence mode="wait" initial={false}>
          {hintOpen ? (
            <motion.div key="hint" initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={POP} className="flex items-start gap-3 rounded-[22px] bg-sun-soft p-4 text-[17px] leading-[26px]" role="status">
              <Prop name="bulb" className="-mt-1 size-10" />
              <MathMarkdown text={question.hint} />
            </motion.div>
          ) : (
            <motion.button key="ask" type="button" exit={{ opacity: 0 }} onClick={onHint} className="flex h-12 items-center gap-2 self-start rounded-full pr-4 pl-2 font-display text-[17px] font-bold text-ink-2 transition-colors hover:bg-raised hover:text-ink">
              <Prop name="bulb" className="size-8" />
              Give me a hint
            </motion.button>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

type OptionState = "idle" | "picked" | "right" | "wrong" | "answer";

const TILE: Record<OptionState, string> = { idle: "", picked: "is-picked", right: "is-right", wrong: "is-wrong", answer: "is-right !bg-card" };
const KEYCAP: Record<OptionState, string> = {
  idle: "bg-raised text-ink-2",
  picked: "bg-sky text-sky-ink",
  right: "bg-accent text-accent-ink",
  wrong: "bg-bad text-bad-ink",
  answer: "bg-accent text-accent-ink",
};

function optionState(isChosen: boolean, verdict: Verdict, isAnswer: boolean): OptionState {
  if (verdict === null) return isChosen ? "picked" : "idle";
  if (isChosen) return verdict;
  return verdict === "wrong" && isAnswer ? "answer" : "idle";
}

interface McqProps {
  /** An option already tried and ruled out. */
  tried: number | null;
  options: readonly string[];
  chosen: number | null;
  verdict: Verdict;
  correctAnswer: string | null;
  onChoose: (i: number) => void;
}

function McqOptions({ tried, options, chosen, verdict, correctAnswer, onChoose }: McqProps) {
  const reduce = useReducedMotion();
  const locked = verdict !== null;
  // Short answers sit two across on wider screens; long ones keep a full line.
  const twoUp = options.every((o) => o.replace(/\\[a-z]+|[{}$]/g, "").length <= 22);
  return (
    <ul role="radiogroup" aria-label="Options" className={`grid gap-3 ${twoUp ? "sm:grid-cols-2" : ""}`}>
      {options.map((opt, i) => {
        const isChosen = chosen === i;
        const state = optionState(isChosen, verdict, correctAnswer === opt);
        const animate = reduce || !isChosen ? undefined : state === "wrong" ? { x: SHAKE_X } : state === "right" ? { scale: [1, 1.03, 1] } : undefined;
        return (
          <li key={i} role="none" className="flex">
            <motion.button
              type="button"
              role="radio"
              aria-checked={isChosen}
              disabled={locked || tried === i}
              onClick={() => {
                play("tap");
                onChoose(i);
              }}
              animate={animate}
              transition={state === "wrong" ? SHAKE : POP}
              data-state={state}
              className={`card-3d flex min-h-[68px] w-full items-center gap-4 px-4 py-3 text-left text-[18px] md:text-[19px] ${TILE[state]} ${tried === i && state === "idle" ? "line-through decoration-2 opacity-60" : locked && state === "idle" ? "opacity-80" : ""}`}
            >
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-[12px] font-display text-[17px] font-extrabold tabular-nums transition-colors ${KEYCAP[state]}`}>
                {state === "right" || state === "answer" ? <Check className="size-5" strokeWidth={3.5} aria-label="Right answer" /> : state === "wrong" || tried === i ? <X className="size-5" strokeWidth={3.5} aria-label={tried === i ? "Already tried" : "Your answer, not right"} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1 [&_.prose-tutor>*]:m-0">
                <MathMarkdown text={opt} />
              </span>
            </motion.button>
          </li>
        );
      })}
    </ul>
  );
}

interface ShortProps {
  unit?: string;
  value: string;
  verdict: Verdict;
  onChange: (text: string) => void;
  onSubmit: () => void;
}

function ShortAnswer({ unit, value, verdict, onChange, onSubmit }: ShortProps) {
  const reduce = useReducedMotion();
  const tone = verdict === "right" ? "is-right" : verdict === "wrong" ? "is-wrong" : "is-field";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (verdict === null && value.trim()) onSubmit();
      }}
    >
      <motion.label animate={!reduce && verdict === "wrong" ? { x: SHAKE_X } : undefined} transition={SHAKE} className={`card-3d flex h-[72px] items-center gap-3 px-5 md:max-w-[420px] ${tone}`}>
        <span className="sr-only">Your answer</span>
        {isMoney(unit) && <span className="font-display text-[24px] font-bold text-ink-2">$</span>}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          readOnly={verdict !== null}
          inputMode="text"
          autoComplete="off"
          autoCapitalize="off"
          autoFocus
          maxLength={60}
          placeholder="Type your answer"
          className="h-full min-w-0 flex-1 bg-transparent font-display text-[24px] font-bold tabular-nums outline-none placeholder:text-[19px] placeholder:font-semibold placeholder:text-ink-3 focus-visible:outline-none"
        />
        {unit && !isMoney(unit) && <span className="font-display text-[20px] font-bold text-ink-2">{unit}</span>}
      </motion.label>
    </form>
  );
}
