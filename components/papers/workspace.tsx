"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { hasInkIn, type Stroke } from "@/lib/papers/crop";
import type { Attempt } from "@/lib/papers/attempt-store";
import type { PublicPaper } from "@/lib/papers/schema";
import { NOTE_SIZE, notesIn, type TextNote } from "@/lib/papers/text-notes";
import { POP } from "@/lib/motion";
import { Sheet } from "../ui/sheet";
import { Otter, OtterFace } from "../otter/otter";
import { PageView, type InkSettings, type NoteHandlers } from "./page-view";
import { SymbolBar } from "./symbol-bar";
import { PEN_COLOURS, Toolbar } from "./toolbar";
import { useAttempt, useWorkingTime } from "./use-attempt";

type InkAction =
  | { kind: "add"; page: number; strokes: Stroke[] }
  | { kind: "erase"; page: number; strokes: Stroke[] }
  | { kind: "note"; page: number; before: TextNote | null; after: TextNote | null };

const SUBJECT_TAB = { maths: "Maths", science: "Science", english: "Writing" } as const;

const HINT_KEY = "kaki-ink-hint";
/** A whole A4 page on a phone is too small to write on, so it opens closer in. */
const PHONE_ZOOM = 1.7;
const PHONE_WIDTH = 640;
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.5;

const coarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

export function Workspace({ paper }: { paper: PublicPaper }) {
  const params = useSearchParams();
  const router = useRouter();
  const { load, update, flush } = useAttempt(paper.id, params.get("attempt"));

  useEffect(() => {
    if (load.status === "moved") router.replace(`/papers/results?paper=${paper.id}&attempt=${load.attempt.id}`);
    if (load.status === "ready" && params.get("attempt") !== load.attempt.id) {
      router.replace(`/papers/${paper.id}?attempt=${load.attempt.id}`, { scroll: false });
    }
  }, [load, params, paper.id, router]);

  if (load.status === "error") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <Otter pose="oops" className="size-44" />
        <p className="font-display text-[26px] font-extrabold">We couldn’t open this paper on this device</p>
        <p className="text-ink-2">Private browsing can block saving. Try a normal window.</p>
      </div>
    );
  }
  if (load.status !== "ready") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3" aria-busy="true">
        <Otter pose="think" priority className="size-40" />
        <p className="font-display text-[20px] font-extrabold">Opening your paper</p>
      </div>
    );
  }
  return <Desk paper={paper} attempt={load.attempt} update={update} flush={flush} />;
}

interface DeskProps {
  paper: PublicPaper;
  attempt: Attempt;
  update: (fn: (a: Attempt) => Attempt) => void;
  flush: () => Promise<void>;
}

function Desk({ paper, attempt, update, flush }: DeskProps) {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState<InkSettings>(() => ({
    tool: "pen",
    color: PEN_COLOURS[1].value,
    // Writing on the paper is how students answer, so every device starts in Write mode.
    mode: "write",
    penSeen: false,
  }));
  const [past, setPast] = useState<InkAction[]>([]);
  const [future, setFuture] = useState<InkAction[]>([]);
  const [zoom, setZoom] = useState(() => (window.innerWidth < PHONE_WIDTH ? PHONE_ZOOM : 1));
  const [confirm, setConfirm] = useState(false);
  const [pageNow, setPageNow] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ page: number; id: string } | null>(null);
  /** The note as it was when editing or dragging began, for one undo step. */
  const noteStart = useRef<TextNote | null>(null);

  // Saved every few seconds rather than every tick, to keep IndexedDB writes light.
  const elapsed = useWorkingTime(attempt.elapsedMs, (ms) => {
    if (Math.floor(ms / 1000) % 5 === 0) update((a) => ({ ...a, elapsedMs: ms }));
  });

  // First-time tip for touch screens.
  useEffect(() => {
    if (!coarse() || localStorage.getItem(HINT_KEY)) return;
    localStorage.setItem(HINT_KEY, "1");
    const show = setTimeout(() => setHint("Write with your finger · scroll with two fingers"), 600);
    const hide = setTimeout(() => setHint(null), 5600);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  // Track which page is in view.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (top) setPageNow(Number((top.target as HTMLElement).dataset.page));
      },
      { root, threshold: [0.25, 0.5, 0.75] },
    );
    root.querySelectorAll("[data-page]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const applyZoom = useCallback((factor: number) => {
    setZoom((z) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z * factor));
      const el = scroller.current;
      if (el && next !== z) {
        const ratio = next / z;
        requestAnimationFrame(() => {
          el.scrollTop *= ratio;
          el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
        });
      }
      return next;
    });
  }, []);

  // Ctrl/⌘ + wheel (and trackpad pinch) zooms the paper, not the page.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      applyZoom(Math.exp(-e.deltaY * 0.01));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [applyZoom]);

  const record = (action: InkAction) => {
    setPast((p) => [...p.slice(-199), action]);
    setFuture([]);
  };

  const setPage = (page: number, fn: (s: Stroke[]) => Stroke[]) =>
    update((a) => ({ ...a, strokes: { ...a.strokes, [page]: fn(a.strokes[page] ?? []) } }));

  const addStroke = (page: number, stroke: Stroke) => {
    setPage(page, (s) => [...s, stroke]);
    record({ kind: "add", page, strokes: [stroke] });
  };

  const eraseStrokes = (page: number, ids: string[]) => {
    const removed = (attempt.strokes[page] ?? []).filter((s) => ids.includes(s.id));
    if (!removed.length) return;
    setPage(page, (s) => s.filter((x) => !ids.includes(x.id)));
    record({ kind: "erase", page, strokes: removed });
  };

  const notesOn = (page: number) => attempt.texts?.[page] ?? [];
  const setNotes = (page: number, fn: (n: TextNote[]) => TextNote[]) =>
    update((a) => ({ ...a, texts: { ...a.texts, [page]: fn(a.texts?.[page] ?? []) } }));
  const putNote = (page: number, id: string, next: TextNote | null) =>
    setNotes(page, (ns) => {
      const rest = ns.filter((n) => n.id !== id);
      return next ? [...rest, next] : rest;
    });

  const note: NoteHandlers = {
    create: (page, x, y) => {
      const n: TextNote = { id: crypto.randomUUID(), x, y, text: "", color: settings.color, size: NOTE_SIZE };
      // Rendered and focused in the same tap, so phones open the keyboard.
      flushSync(() => {
        setNotes(page, (ns) => [...ns, n]);
        setEditing({ page, id: n.id });
      });
      noteStart.current = null;
      document.getElementById(`note-${n.id}`)?.focus({ preventScroll: true });
    },
    focus: (page, id) => {
      setEditing({ page, id });
      const found = notesOn(page).find((n) => n.id === id);
      if (found?.text) noteStart.current = found;
    },
    blur: (page, id) => {
      setEditing((e) => (e?.id === id ? null : e));
      const now = notesOn(page).find((n) => n.id === id) ?? null;
      const before = noteStart.current?.id === id ? noteStart.current : null;
      noteStart.current = null;
      if (now && !now.text.trim()) {
        putNote(page, id, null);
        if (before) record({ kind: "note", page, before, after: null });
        return;
      }
      if (now && (now.text !== before?.text || now.x !== before?.x || now.y !== before?.y)) {
        record({ kind: "note", page, before, after: now });
      }
    },
    text: (page, id, text) => setNotes(page, (ns) => ns.map((n) => (n.id === id ? { ...n, text } : n))),
    move: (page, id, x, y) => setNotes(page, (ns) => ns.map((n) => (n.id === id ? { ...n, x, y } : n))),
    remove: (page, id) => {
      const gone = notesOn(page).find((n) => n.id === id);
      if (!gone) return;
      putNote(page, id, null);
      setEditing((e) => (e?.id === id ? null : e));
      const before = noteStart.current?.id === id ? noteStart.current : gone;
      noteStart.current = null;
      if (before.text.trim()) record({ kind: "note", page, before, after: null });
    },
  };

  const insertSymbol = (sym: string) => {
    if (!editing) return;
    const el = document.getElementById(`note-${editing.id}`) as HTMLTextAreaElement | null;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setRangeText(sym, el.selectionStart, el.selectionEnd, "end");
    note.text(editing.page, editing.id, el.value);
  };

  const invert = (action: InkAction, undo: boolean) => {
    if (action.kind === "note") {
      const id = (action.before ?? action.after)!.id;
      putNote(action.page, id, undo ? action.before : action.after);
      return;
    }
    const adding = (action.kind === "add") !== undo;
    const ids = new Set(action.strokes.map((s) => s.id));
    setPage(action.page, (s) => (adding ? [...s.filter((x) => !ids.has(x.id)), ...action.strokes] : s.filter((x) => !ids.has(x.id))));
  };

  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    invert(last, true);
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [...f, last]);
  };
  const redo = () => {
    const next = future.at(-1);
    if (!next) return;
    invert(next, false);
    setFuture((f) => f.slice(0, -1));
    setPast((p) => [...p, next]);
  };

  // Keyboard: ⌘Z / ⇧⌘Z.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      if ((e.target as HTMLElement).closest("input,textarea")) return;
      e.preventDefault();
      document.getElementById(e.shiftKey ? "ink-redo" : "ink-undo")?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // A question counts as answered once there is ink inside its box; Kaki reads it from there.
  const inked = new Set(
    paper.questions
      .filter((q) => {
        const { width, height } = paper.pages[q.page];
        return hasInkIn(attempt.strokes[q.page] ?? [], q.box, width, height) || notesIn(notesOn(q.page), q.box, width, height).length > 0;
      })
      .map((q) => q.n),
  );
  const blank = paper.questions.length - inked.size;

  // Keep the library's "written so far" count in step.
  useEffect(() => {
    if (attempt.written !== inked.size) update((a) => ({ ...a, written: inked.size }));
  }, [attempt.written, inked.size, update]);

  const exit = async () => {
    update((a) => ({ ...a, elapsedMs: elapsed }));
    await flush();
    router.push("/papers");
  };

  const submit = async () => {
    update((a) => ({ ...a, status: "marking", submittedAt: Date.now(), elapsedMs: elapsed }));
    await flush();
    router.push(`/papers/results?paper=${paper.id}&attempt=${attempt.id}`);
  };

  const notePen = (e: React.PointerEvent) => {
    if (e.pointerType === "pen" && !settings.penSeen) {
      setSettings((s) => ({ ...s, penSeen: true, mode: "write" }));
      setHint("Pen found. Your pen writes and your finger scrolls.");
      setTimeout(() => setHint(null), 4000);
    }
  };

  return (
    <div className="flex h-dvh flex-col bg-raised">
      <Toolbar
        settings={settings}
        onSettings={(s) => setSettings((cur) => ({ ...cur, ...s }))}
        elapsedMs={elapsed}
        limitMinutes={paper.minutes}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={undo}
        onRedo={redo}
        onZoom={applyZoom}
        written={inked.size}
        total={paper.questions.length}
        onSubmit={() => setConfirm(true)}
        onExit={exit}
      />
      <button id="ink-undo" type="button" hidden onClick={undo} />
      <button id="ink-redo" type="button" hidden onClick={redo} />

      <div className="flex min-h-0 flex-1">
        <nav className="hidden w-[112px] shrink-0 flex-col items-center gap-3 overflow-y-auto bg-card px-3 py-4 md:flex" aria-label="Pages">
          <p className="font-display text-[15px] font-bold text-ink-2 tabular-nums">
            {pageNow + 1}/{paper.pages.length}
          </p>
          {paper.pages.map((p, i) => (
            <button
              key={p.src}
              type="button"
              onClick={() => document.getElementById(`page-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
              aria-label={`Go to page ${i + 1}`}
              aria-current={pageNow === i ? "page" : undefined}
              className="group flex flex-col items-center gap-1"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small thumbnail of our own page route */}
              <img
                src={p.src}
                alt=""
                width={80}
                height={Math.round((80 * p.height) / p.width)}
                loading="lazy"
                className="w-20 rounded-lg border-2 border-hair-strong bg-white group-aria-[current=page]:border-sun group-aria-[current=page]:ring-2 group-aria-[current=page]:ring-sun/50"
              />
              <span className="font-display text-[14px] font-bold text-ink-3 group-aria-[current=page]:text-ink">{i + 1}</span>
            </button>
          ))}
        </nav>

        <div ref={scroller} onPointerDownCapture={notePen} className="relative min-w-0 flex-1 overflow-auto overscroll-contain">
          <div className="mx-auto flex flex-col gap-5 px-3 py-4 md:px-6 md:py-6" style={{ width: `min(100%, ${Math.round(880 * zoom)}px)`, minWidth: zoom > 1 ? `${Math.round(100 * zoom)}%` : undefined }}>
            {paper.pages.map((p, i) => (
              <PageView
                key={p.src}
                index={i}
                src={p.src}
                width={p.width}
                height={p.height}
                strokes={attempt.strokes[i] ?? []}
                settings={settings}
                onAdd={addStroke}
                onErase={eraseStrokes}
                onPan={(dx, dy) => scroller.current?.scrollBy({ left: -dx, top: -dy })}
                onPinch={(f) => applyZoom(f)}
                notes={notesOn(i)}
                editingNote={editing?.page === i ? editing.id : null}
                note={note}
              />
            ))}
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <Otter pose="proud" className="size-36" />
              <p className="font-display text-[22px] font-extrabold">That’s the last page</p>
              <button type="button" onClick={() => setConfirm(true)} className="btn-3d h-14 px-7 text-[18px]">
                Hand in my paper
              </button>
            </div>
          </div>
          <span className="pointer-events-none fixed bottom-4 left-4 rounded-full bg-ink/80 px-3 py-1 font-display text-[14px] font-bold text-page tabular-nums md:hidden">
            {pageNow + 1}/{paper.pages.length}
          </span>
        </div>

      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Hand in your paper?">
        <div className="flex flex-col items-center gap-3 pb-2 text-center">
          <Otter pose={blank ? "think" : "proud"} className="size-40" />
          <p className="text-[17px] text-ink-2">
            {blank === 0
              ? "You’ve written on every question. Kaki will read and mark it now."
              : `${blank} ${blank === 1 ? "question has" : "questions have"} no writing yet. You can go back, or hand it in as it is.`}
          </p>
          <div className="mt-2 grid w-full grid-cols-2 gap-3">
            <button type="button" onClick={() => setConfirm(false)} className="btn-3d is-ghost h-13 text-[17px]">
              Keep working
            </button>
            <button type="button" onClick={submit} className="btn-3d h-13 text-[17px]">
              Mark my paper
            </button>
          </div>
        </div>
      </Sheet>

      <AnimatePresence>
        {editing && (
          <SymbolBar
            initial={SUBJECT_TAB[paper.subject as keyof typeof SUBJECT_TAB] ?? "Maths"}
            onInsert={insertSymbol}
            onDone={() => (document.activeElement as HTMLElement | null)?.blur()}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {hint && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={POP}
            role="status"
            className="pointer-events-none fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink py-2 pr-5 pl-2 font-display text-[15px] font-semibold whitespace-nowrap text-page shadow-float"
          >
            <span className="relative size-9 overflow-hidden rounded-full bg-sun">
              <OtterFace className="absolute top-[12%] left-[4%] w-[92%]" />
            </span>
            {hint}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
