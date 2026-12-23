"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { LESSONS_PER_UNIT, passMark, type NodeStatus, type PathNode, type UnitView } from "@/lib/game/path";
import { XP } from "@/lib/game/xp";
import type { StonePoint } from "@/lib/game/river";
import type { SubjectId } from "@/lib/syllabus";
import { POP } from "@/lib/motion";
import { Prop } from "../ui/prop";
import { LEVEL_NAME, lessonHref } from "./links";

type Node = PathNode & { status: NodeStatus };

/** Picture sizes that keep stones and checkpoints at the same scale as the river. */
const ART = { lesson: { size: 158, hit: 88, lift: 11 }, checkpoint: { size: 190, hit: 104, lift: 0 } } as const;
/** Dark enough to read on each stone's bright enamel. */
const NUMERAL = { done: "#6b4300", locked: "#4a5f58", maths: "#4a1d06", science: "#043a25", english: "#062a5c" } as const;
const STATUS_WORD = { done: "done", current: "up next", locked: "locked" } as const;
const POPOVER = 288;
const PHONE_ROOM = 48;

interface StoneProps {
  node: Node;
  unit: UnitView;
  subject: SubjectId;
  at: StonePoint;
  open: boolean;
  onToggle: () => void;
}

export function Stone({ node, unit, subject, at, open, onToggle }: StoneProps) {
  const reduce = useReducedMotion();
  const big = node.kind === "checkpoint";
  const art = ART[node.kind];
  const look = node.status === "done" ? "done" : node.status === "current" ? subject : "locked";
  const name = big ? `${unit.name} checkpoint` : `${unit.name} lesson ${node.index + 1}`;

  return (
    <div className="absolute" style={{ left: at.x, top: at.y, zIndex: open ? 20 : 2 }}>
      <motion.button
        type="button"
        onClick={onToggle}
        aria-label={`${name}: ${STATUS_WORD[node.status]}`}
        aria-expanded={open}
        // Locked stones can still be tapped, but the Tab key skips to ones that can be played.
        tabIndex={node.status === "locked" ? -1 : undefined}
        data-current={node.status === "current" || undefined}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.95, y: 3 }}
        transition={POP}
        className="group absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
        style={{ width: art.hit, height: art.hit }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized art */}
        <img
          src={`/art/props/${big ? "gate" : "stone"}-${look}.webp`}
          alt=""
          width={art.size}
          height={art.size}
          draggable={false}
          className="pointer-events-none absolute max-w-none select-none dark:brightness-[.82]"
          style={{ width: art.size, height: art.size, top: (art.hit - art.size) / 2 - (big ? 14 : 0), left: (art.hit - art.size) / 2 }}
        />
        <span className="relative font-display text-[31px] leading-none font-black" style={{ color: NUMERAL[look], transform: `translateY(-${art.lift}px) scaleY(.86)` }}>
          {node.status === "done" ? <Check className="size-9" strokeWidth={4.5} aria-hidden /> : big ? <Prop name="trophy" dim={node.status === "locked"} className="size-12" /> : node.index + 1}
        </span>
      </motion.button>

      {node.status === "current" && !open && (
        <motion.div
          className="pointer-events-none absolute bottom-[52px] left-0 -translate-x-1/2"
          animate={reduce ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <span className="relative block rounded-2xl bg-sun px-4 py-1.5 font-display text-[17px] font-extrabold text-sun-ink shadow-float">
            Start
            <span className="absolute top-full left-1/2 -mt-1.5 size-3 -translate-x-1/2 rotate-45 rounded-[2px] bg-sun" />
          </span>
        </motion.div>
      )}

      <AnimatePresence>{open && <StoneCard node={node} unit={unit} shift={Math.max(-PHONE_ROOM, Math.min(PHONE_ROOM, at.x)) - at.x} />}</AnimatePresence>
    </div>
  );
}

function StoneCard({ node, unit, shift }: { node: Node; unit: UnitView; shift: number }) {
  const locked = node.status === "locked";
  const xp = node.questions * XP.correct + XP.finish;
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.96 }}
      transition={POP}
      className="absolute top-[54px] rounded-[26px] bg-card p-4 shadow-float"
      style={{ width: POPOVER, left: shift - POPOVER / 2, transformOrigin: `${POPOVER / 2 - shift}px 0` }}
    >
      <span className="absolute -top-1.5 size-4 rotate-45 rounded-[3px] bg-card" style={{ left: POPOVER / 2 - shift - 8 }} />
      <p className="font-display text-[20px] leading-tight font-extrabold">{node.kind === "checkpoint" ? "Unit checkpoint" : `Lesson ${node.index + 1} of ${LESSONS_PER_UNIT}`}</p>
      <p className="mt-0.5 text-[15px] text-ink-2">{locked ? "Finish the stones before this one first." : node.kind === "checkpoint" ? `${node.questions} questions. Get ${passMark(node.questions, false)} right first time to pass.` : `${LEVEL_NAME[node.difficulty]}, ${node.questions} questions`}</p>
      {!locked && (
        <Link
          href={lessonHref(unit.id, node.index)}
          className="btn-3d mt-3.5 h-13 w-full text-[18px]"
        >
          {node.status === "done" ? "Play again" : "Start"}
          <span className="flex items-center gap-0.5 text-[16px] opacity-90">
            +{xp}
            <Prop name="bolt" className="size-5" />
          </span>
        </Link>
      )}
    </motion.div>
  );
}
