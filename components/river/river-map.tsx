"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { OtterAccessory } from "@/lib/game/closet";
import { CHECKPOINT_QUESTIONS, LESSONS_PER_UNIT, NODES_PER_UNIT, passMark, type UnitView } from "@/lib/game/path";
import { TILE_HEIGHT, stonePoints, tileFor } from "@/lib/game/river";
import type { SubjectId } from "@/lib/syllabus";
import { POP } from "@/lib/motion";
import { play } from "@/lib/sfx";
import { SUBJECT_STYLE } from "../game/subject-icon";
import { Otter, OtterFace } from "../otter/otter";
import { Prop } from "../ui/prop";
import { Sheet } from "../ui/sheet";
import { Stone } from "./stone";
import { lessonHref } from "./links";

/** Ground colour past the edge of the tiles, for very wide screens. */
const GROUND: Record<SubjectId, string> = { maths: "bg-[#a3dd7f] dark:bg-[#24493f]", science: "bg-[#6dc06a] dark:bg-[#1c4038]", english: "bg-[#a7dd86] dark:bg-[#24493f]" };

/** Share of the screen a stone can sit down and still leave room for the sign above it. */
const SIGN_FITS = 0.68;

interface RiverMapProps {
  units: readonly UnitView[];
  subject: SubjectId;
  outfit: OtterAccessory;
  /** Missed questions waiting: they swim beside Kaki. */
  fish: number;
  /** Saved progress has loaded, so Kaki's place is known. */
  ready: boolean;
  /** Tells the page a stone's card is open, so nothing floats over it. */
  onCard: (open: boolean) => void;
}

export function RiverMap({ units, subject, outfit, fish, ready, onCard }: RiverMapProps) {
  const [open, setOpen] = useState<string | null>(null);
  const [jump, setJump] = useState<UnitView | null>(null);
  useEffect(() => onCard(open !== null), [onCard, open]);
  const root = useRef<HTMLDivElement>(null);
  const currentUnit = units.findIndex((u) => u.nodes.some((n) => n.status === "current"));
  const [away, setAway] = useState<"up" | "down" | null>(null);

  const goToKaki = useCallback((behavior: ScrollBehavior) => {
    const el = root.current?.querySelector("[data-current]");
    if (!el) return;
    const stone = window.scrollY + el.getBoundingClientRect().top;
    const unitTop = Math.floor(stone / TILE_HEIGHT) * TILE_HEIGHT;
    // Early stones: start at the unit's sign. Later ones: put the stone near the middle.
    const fits = stone - unitTop < window.innerHeight * SIGN_FITS;
    window.scrollTo({ top: fits ? unitTop : stone - window.innerHeight * 0.42, behavior });
  }, []);

  // Open the map where Kaki is, not at the top of the river.
  useEffect(() => {
    if (!ready) return;
    if (currentUnit > 0 || units[0]?.nodes[0]?.status === "done") goToKaki("instant");
    else window.scrollTo({ top: 0, behavior: "instant" });
    // Only when the subject changes; finishing a lesson reloads the page anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, ready, goToKaki]);

  useEffect(() => {
    const el = root.current?.querySelector("[data-current]");
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setAway(e.isIntersecting ? null : e.boundingClientRect.top < 0 ? "up" : "down"), { rootMargin: "-60px 0px -80px" });
    io.observe(el);
    return () => io.disconnect();
  }, [subject, currentUnit]);

  // Tapping the water or pressing Escape closes an open stone.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div ref={root} className={`relative overflow-hidden ${GROUND[subject]}`} style={{ height: units.length * TILE_HEIGHT }} onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
      {units.map((unit) => {
        const points = stonePoints(subject, unit.index);
        const here = unit.nodes.findIndex((n) => n.status === "current");
        const side = here >= 0 && points[here].x > 0 ? -1 : 1;
        return (
          <section key={unit.id} aria-label={`Unit ${unit.index + 1}: ${unit.name}`} className="absolute inset-x-0" style={{ top: unit.index * TILE_HEIGHT, height: TILE_HEIGHT, zIndex: open?.startsWith(`${unit.id}#`) ? 10 : 1 }}>
            <div className="absolute inset-y-0 left-1/2 w-0 lg:left-[calc(50%-184px)]">
              <Tile name={tileFor(subject, unit.index)} eager={Math.abs(unit.index - Math.max(0, currentUnit)) < 1} onTap={() => setOpen(null)} />
              <UnitSign unit={unit} subject={subject} onJump={() => setJump(unit)} />
              {unit.nodes.map((node, i) => {
                const key = `${unit.id}#${i}`;
                return (
                  <Stone
                    key={key}
                    node={node}
                    unit={unit}
                    subject={subject}
                    at={points[i]}
                    open={open === key}
                    onToggle={() => {
                      play("tap");
                      setOpen((cur) => (cur === key ? null : key));
                    }}
                  />
                );
              })}
              {here >= 0 && (
                <motion.div className="pointer-events-none absolute z-[3] size-[124px]" initial={false} animate={{ left: points[here].x + side * 88 - 62, top: points[here].y - 48 }} transition={{ type: "spring", stiffness: 60, damping: 14 }}>
                  <Otter pose="swim" accessory={outfit} priority className="size-full dark:brightness-90" />
                </motion.div>
              )}
              {here >= 0 && fish > 0 && <Fish count={fish} x={points[here].x - side * 84} y={points[here].y + 70} />}
            </div>
          </section>
        );
      })}

      <Sheet open={jump !== null} onClose={() => setJump(null)} title={`Jump to ${jump?.name.toLowerCase() ?? ""}?`}>
        <div className="flex flex-col items-center gap-2 pb-2 text-center">
          <Otter pose="teach" className="size-40" />
          <p className="text-[18px] leading-[27px]">
            Get <strong className="font-bold">{passMark(CHECKPOINT_QUESTIONS, true)} of {CHECKPOINT_QUESTIONS}</strong> right first time and everything up to here opens.
          </p>
          <p className="text-[16px] text-ink-2">Miss it and nothing changes.</p>
          {jump && (
            <Link href={lessonHref(jump.id, LESSONS_PER_UNIT, true)} className="btn-3d mt-3 h-14 w-full text-[18px]">
              Take the jump test
            </Link>
          )}
        </div>
      </Sheet>

      <AnimatePresence>
        {away && !open && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.9 }}
            transition={POP}
            onClick={() => goToKaki("smooth")}
            className="fixed right-4 bottom-[calc(92px+env(safe-area-inset-bottom))] z-30 flex h-13 items-center gap-1.5 rounded-full bg-card pr-4 pl-1.5 font-display text-[16px] font-bold shadow-float md:bottom-6 lg:right-[392px]"
          >
            <span className="relative size-10 overflow-hidden rounded-full bg-sun">
              <OtterFace accessory={outfit} className="absolute top-[12%] left-[4%] w-[92%]" />
            </span>
            Find Kaki
            {away === "up" ? <ArrowUp className="size-5" strokeWidth={3} /> : <ArrowDown className="size-5" strokeWidth={3} />}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/** One stretch of river. Hidden copies (the other theme) never download: lazy images skip display:none. */
function Tile({ name, eager, onTap }: { name: string; eager: boolean; onTap: () => void }) {
  const shared = "absolute top-0 left-0 h-[901px] w-[860px] max-w-none -translate-x-1/2 select-none md:w-[1800px]";
  return (
    <div onClick={onTap}>
      {(["", "-night"] as const).map((time) => (
        <picture key={time} className="contents">
          <source media="(max-width: 767px)" srcSet={`/art/world/m/${name}${time}.webp`} />
          { }
          <img src={`/art/world/${name}${time}.webp`} alt="" loading="lazy" fetchPriority={eager ? "high" : "auto"} decoding="async" draggable={false} className={`${shared} ${time ? "hidden dark:block" : "dark:hidden"}`} />
        </picture>
      ))}
    </div>
  );
}

function UnitSign({ unit, subject, onJump }: { unit: UnitView; subject: SubjectId; onJump: () => void }) {
  const style = SUBJECT_STYLE[subject];
  const done = unit.nodes.filter((n) => n.status === "done").length;
  const locked = unit.nodes.every((n) => n.status === "locked") && unit.index > 0;
  return (
    <div className="absolute top-[84px] left-0 z-[4] flex w-[340px] -translate-x-1/2 items-center gap-3.5 rounded-[24px] bg-card p-3 pr-4 shadow-float">
      <span className="flex size-[58px] shrink-0 items-center justify-center rounded-[16px] font-display text-[34px] leading-none font-black" style={{ background: unit.complete ? "var(--sun)" : locked ? "var(--raised)" : style.fill, color: unit.complete ? "var(--sun-ink)" : locked ? "var(--ink-3)" : subject === "maths" ? "#2b1206" : "#fff" }}>
        {unit.index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[19px] leading-[22px] font-extrabold">{unit.name}</h2>
        <div className="mt-1.5 flex gap-1" role="img" aria-label={`${done} of ${NODES_PER_UNIT} stones done`}>
          {unit.nodes.map((n, i) => (
            <span key={i} className={`h-1.5 rounded-full ${i === NODES_PER_UNIT - 1 ? "w-8" : "w-5"}`} style={{ background: n.status === "done" ? "var(--sun)" : "var(--raised)" }} />
          ))}
        </div>
      </div>
      {locked && (
        <button type="button" onClick={onJump} className="btn-3d is-ghost h-11 shrink-0 rounded-[14px] px-3 text-[15px]" aria-label={`Jump ahead to ${unit.name}`}>
          Jump here
        </button>
      )}
    </div>
  );
}

/** Questions that got away, swimming nearby until they are caught. */
function Fish({ count, x, y }: { count: number; x: number; y: number }) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push("/review")} aria-label={`${count} missed ${count === 1 ? "question" : "questions"} to catch`} className="absolute z-[3] size-16 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: x, top: y }}>
      <Prop name="fish" className="kaki-bob absolute inset-0 size-16" />
      <span className="absolute -top-1 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-bad px-1.5 font-display text-[14px] font-extrabold text-bad-ink tabular-nums shadow-sm">{count}</span>
    </button>
  );
}
