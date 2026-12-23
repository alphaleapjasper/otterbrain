"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { POP } from "@/lib/motion";
import { play } from "@/lib/sfx";
import { SYMBOL_GROUPS } from "@/lib/papers/text-notes";

interface SymbolBarProps {
  /** Starting tab, from the paper's subject. */
  initial: (typeof SYMBOL_GROUPS)[number]["name"];
  onInsert: (text: string) => void;
  onDone: () => void;
}

/** Keeps the bar above the on-screen keyboard on phones and tablets. */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, []);
  return inset;
}

/** Big tappable keys for the symbols a primary pupil can't easily type: ×, ÷, ½, cm², →, and so on. */
export function SymbolBar({ initial, onInsert, onDone }: SymbolBarProps) {
  const [tab, setTab] = useState<string>(initial);
  const inset = useKeyboardInset();
  const keys = SYMBOL_GROUPS.find((g) => g.name === tab)?.keys ?? SYMBOL_GROUPS[0].keys;

  // Every key keeps focus in the text box, so the caret and keyboard stay put.
  const keep = (e: React.PointerEvent) => e.preventDefault();

  return (
    <motion.div
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 40, opacity: 0 }}
      transition={POP}
      onPointerDown={keep}
      style={{ bottom: inset }}
      className="fixed inset-x-0 z-40 bg-card pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-float backdrop-blur"
      role="toolbar"
      aria-label="Symbols"
    >
      <div className="mx-auto flex max-w-[880px] items-center gap-1 px-3 pt-2">
        {SYMBOL_GROUPS.map((g) => (
          <button
            key={g.name}
            type="button"
            aria-pressed={tab === g.name}
            onPointerDown={keep}
            onClick={() => setTab(g.name)}
            className="h-9 rounded-xl px-3 font-display text-[15px] font-bold text-ink-2 aria-pressed:bg-sun-soft aria-pressed:text-ink"
          >
            {g.name}
          </button>
        ))}
        <span className="flex-1" />
        <button type="button" onPointerDown={keep} onClick={onDone} className="btn-3d h-9 px-4 text-[15px]">
          Done
        </button>
      </div>
      <div className="mx-auto flex max-w-[880px] gap-1.5 overflow-x-auto px-3 pt-2 pb-1 sm:flex-wrap">
        {keys.map((k, i) => (
          <button
            key={`${k}-${i}`}
            type="button"
            aria-label={`Insert ${k}`}
            onPointerDown={keep}
            onClick={() => {
              play("tap");
              onInsert(k);
            }}
            className="flex h-12 min-w-12 shrink-0 items-center justify-center rounded-2xl bg-raised px-2.5 text-[21px] font-semibold text-ink shadow-[0_3px_0_var(--hair-strong)] active:translate-y-[2px] active:shadow-none"
          >
            {k}
          </button>
        ))}
      </div>
    </motion.div>
  );
}
