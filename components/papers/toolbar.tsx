"use client";

import { motion } from "motion/react";
import { Eraser, Hand, Highlighter, PenLine, Pencil, Redo2, Timer, Type, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useState, type ReactNode } from "react";
import { POP } from "@/lib/motion";
import { play } from "@/lib/sfx";
import { formatClock } from "./use-attempt";
import type { InkSettings, InkTool, InputMode } from "./page-view";

export const PEN_COLOURS = [
  { name: "Black", value: "#1d1612" },
  { name: "Blue", value: "#2563d9" },
  { name: "Red", value: "#e0453a" },
] as const;

interface ToolbarProps {
  settings: InkSettings;
  onSettings: (s: Partial<InkSettings>) => void;
  elapsedMs: number;
  limitMinutes: number;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoom: (factor: number) => void;
  written: number;
  total: number;
  onSubmit: () => void;
  onExit: () => void;
}

export function Toolbar(p: ToolbarProps) {
  const [colours, setColours] = useState(false);
  const over = p.elapsedMs > p.limitMinutes * 60_000;
  const pick = (tool: InkTool, color?: string) => {
    play("tap");
    p.onSettings({ tool, ...(color ? { color } : {}), ...(p.settings.mode === "scroll" ? { mode: "write" as InputMode } : {}) });
  };
  const active = (tool: InkTool, color?: string) =>
    p.settings.mode === "write" && p.settings.tool === tool && (!color || p.settings.color === color);

  const pens = PEN_COLOURS.map((c) => (
    <ToolButton key={c.value} label={`${c.name} pen`} pressed={active("pen", c.value)} onClick={() => { pick("pen", c.value); setColours(false); }}>
      <span className="flex size-7 items-center justify-center rounded-full ring-2 ring-hair-strong" style={{ background: c.value }}>
        {active("pen", c.value) && <Pencil className="size-3.5 text-white" strokeWidth={3} />}
      </span>
    </ToolButton>
  ));
  const undo = (
    <ToolButton label="Undo" disabled={!p.canUndo} onClick={p.onUndo}>
      <Undo2 className="size-5" strokeWidth={2.4} />
    </ToolButton>
  );
  const redo = (
    <ToolButton label="Redo" disabled={!p.canRedo} onClick={p.onRedo}>
      <Redo2 className="size-5" strokeWidth={2.4} />
    </ToolButton>
  );
  const eraser = (
    <ToolButton label="Eraser" pressed={active("eraser")} onClick={() => pick("eraser")}>
      <Eraser className="size-5" strokeWidth={2.4} />
    </ToolButton>
  );
  const rest = (
    <>
      <ToolButton label="Text box: tap the paper to type" pressed={active("text")} onClick={() => pick("text")}>
        <Type className="size-5" strokeWidth={2.6} />
      </ToolButton>
      <ToolButton label="Highlighter" pressed={active("highlighter")} onClick={() => pick("highlighter")}>
        <Highlighter className="size-5" strokeWidth={2.4} />
      </ToolButton>
    </>
  );
  const zoom = (
    <>
      <ToolButton label="Zoom out" onClick={() => p.onZoom(1 / 1.2)}>
        <ZoomOut className="size-5" strokeWidth={2.4} />
      </ToolButton>
      <ToolButton label="Zoom in" onClick={() => p.onZoom(1.2)}>
        <ZoomIn className="size-5" strokeWidth={2.4} />
      </ToolButton>
    </>
  );

  const modeSwitch = (
    <div className="relative flex shrink-0 rounded-2xl bg-raised p-1" role="radiogroup" aria-label="Input mode">
      {(
        [
          ["write", "Write", Pencil],
          ["scroll", "Scroll", Hand],
        ] as const
      ).map(([mode, label, Icon]) => {
        const on = p.settings.mode === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              play("tap");
              p.onSettings({ mode });
            }}
            className={`relative flex h-10 items-center gap-1.5 rounded-xl px-3 font-display text-[15px] font-bold transition-colors ${on ? "text-ink" : "text-ink-2"}`}
          >
            {on && (
              <motion.span
                layoutId="ink-mode"
                transition={POP}
                className="absolute inset-0 rounded-xl bg-card shadow-sm"
              />
            )}
            <Icon className="relative size-4" strokeWidth={2.6} />
            <span className="relative max-md:sr-only">{label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="relative z-10 bg-card shadow-card">
      <div className="flex h-16 items-center gap-2 px-3 md:px-4">
        <button type="button" onClick={p.onExit} aria-label="Save and leave" className="btn-3d is-ghost size-11 shrink-0 !p-0">
          <X className="size-5" strokeWidth={2.8} />
        </button>
        <span
          className={`flex h-11 shrink-0 items-center gap-1.5 rounded-2xl px-3 font-display text-[17px] font-bold tabular-nums ${
            over ? "bg-xp-soft text-xp-text" : "bg-raised text-ink-2"
          }`}
          aria-label={`Time spent ${formatClock(p.elapsedMs)}${over ? ", past the paper's time" : ""}`}
        >
          <Timer className="size-5" strokeWidth={2.4} />
          {formatClock(p.elapsedMs)}
        </span>
        <div className="mx-2 hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto lg:flex">
          {pens}
          {rest}
          {eraser}
          <Divider />
          {undo}
          {redo}
          <Divider />
          {zoom}
        </div>
        <div className="flex-1 lg:hidden" />
        <div className="hidden md:block">{modeSwitch}</div>
        <span
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-raised px-3 font-display text-[15px] font-bold text-ink-2 tabular-nums"
          aria-label={`${p.written} of ${p.total} questions written on`}
        >
          <PenLine className="size-5" strokeWidth={2.4} />
          {p.written}/{p.total}
        </span>
        <button type="button" onClick={p.onSubmit} className="btn-3d h-11 shrink-0 px-4 text-[16px]">
          Hand in
        </button>
      </div>
      {/* Phones: pen, eraser and undo are always in reach; the rest scrolls after them. */}
      <div className="relative flex h-14 items-center gap-1 border-t border-hair px-2 lg:hidden">
        <div className="md:hidden">{modeSwitch}</div>
        <Divider />
        <ToolButton label="Pen colour" pressed={p.settings.mode === "write" && p.settings.tool === "pen"} expanded={colours} onClick={() => (p.settings.tool === "pen" && p.settings.mode === "write" ? setColours((c) => !c) : pick("pen"))}>
          <span className="flex size-7 items-center justify-center rounded-full ring-2 ring-hair-strong" style={{ background: p.settings.color }}>
            <Pencil className="size-3.5 text-white" strokeWidth={3} />
          </span>
        </ToolButton>
        {eraser}
        {undo}
        <Divider />
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {rest}
          {redo}
          {zoom}
        </div>
        {colours && <div className="absolute top-full left-24 z-20 mt-1.5 flex gap-1 rounded-[20px] bg-card p-1.5 shadow-float md:left-4">{pens}</div>}
      </div>
    </div>
  );
}

interface ToolButtonProps {
  label: string;
  pressed?: boolean;
  /** For a button that opens more choices. */
  expanded?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function ToolButton({ label, pressed, expanded, disabled, onClick, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={expanded === undefined ? pressed : undefined}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
      className={`flex size-11 shrink-0 items-center justify-center rounded-2xl text-ink-2 transition-[background-color,transform] active:scale-95 disabled:opacity-35 ${
        pressed ? "bg-sun-soft text-ink ring-2 ring-sun" : "hover:bg-raised"
      }`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-0.5 h-7 w-0.5 shrink-0 rounded-full bg-hair-strong" aria-hidden="true" />;
}
