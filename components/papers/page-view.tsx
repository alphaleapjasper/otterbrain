"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { strokePath, type Stroke } from "@/lib/papers/crop";
import { noteBounds, type TextNote } from "@/lib/papers/text-notes";
import { NoteBox } from "./note-box";

export type InkTool = "pen" | "highlighter" | "eraser" | "text";
export type InputMode = "write" | "scroll";

export interface InkSettings {
  tool: InkTool;
  color: string;
  mode: InputMode;
  /** Once a stylus is used, fingers only scroll (palm rejection). */
  penSeen: boolean;
}

export const HIGHLIGHT = "#ffd23f";
const PEN_SIZE = 4.2;
const HIGHLIGHT_SIZE = 24;
const ERASE_RADIUS = 16;

interface PageViewProps {
  index: number;
  src: string;
  width: number;
  height: number;
  strokes: readonly Stroke[];
  settings: InkSettings;
  onAdd: (page: number, stroke: Stroke) => void;
  onErase: (page: number, ids: string[]) => void;
  /** Two-finger pan and pinch while writing. */
  onPan: (dx: number, dy: number) => void;
  onPinch: (factor: number, clientX: number, clientY: number) => void;
  notes: readonly TextNote[];
  editingNote: string | null;
  note: NoteHandlers;
}

/** What a page can do with its text boxes; the workspace owns the state and the undo history. */
export interface NoteHandlers {
  create: (page: number, x: number, y: number) => void;
  focus: (page: number, id: string) => void;
  blur: (page: number, id: string) => void;
  text: (page: number, id: string, text: string) => void;
  move: (page: number, id: string, x: number, y: number, done: boolean) => void;
  remove: (page: number, id: string) => void;
}

const TAP_SLOP = 10;

/** One printed page with its ink layer. */
export function PageView(props: PageViewProps) {
  const { index, src, width, height, strokes, settings, onAdd, onErase, onPan, onPinch, notes, editingNote, note } = props;
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<Stroke | null>(null);
  const liveRef = useRef<Stroke | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ mid: { x: number; y: number }; dist: number } | null>(null);
  const erasing = useRef<Set<string> | null>(null);
  const frame = useRef(0);
  const tap = useRef<{ x: number; y: number } | null>(null);

  const toPage = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height] as const;
  };

  /** Pens always write; fingers write only in Write mode; the mouse writes in Write mode. */
  const writes = (e: ReactPointerEvent) =>
    e.pointerType === "pen" || (settings.mode === "write" && !(settings.penSeen && e.pointerType === "touch"));
  const fingersPan = settings.mode === "write" || settings.penSeen;

  const gestureState = () => {
    const pts = [...touches.current.values()];
    if (pts.length < 2) return { mid: pts[0], dist: 0 };
    const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    return { mid, dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) };
  };

  const eraseAt = (x: number, y: number) => {
    const hit = strokes.filter(
      (s) => !erasing.current?.has(s.id) && s.points.some(([px, py]) => Math.hypot(px - x, py - y) < ERASE_RADIUS + s.size / 2),
    );
    for (const n of notes) {
      const b = noteBounds(n);
      if (x >= b.x - ERASE_RADIUS && x <= b.x + b.w + ERASE_RADIUS && y >= b.y - ERASE_RADIUS && y <= b.y + b.h + ERASE_RADIUS) note.remove(index, n.id);
    }
    if (!hit.length) return;
    hit.forEach((s) => erasing.current?.add(s.id));
    onErase(index, hit.map((s) => s.id));
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.current.size === 2 || (settings.penSeen && touches.current.size === 1)) {
        // A second finger turns the gesture into scrolling: drop the stroke the first finger began.
        liveRef.current = null;
        setLive(null);
        gesture.current = gestureState();
        return;
      }
    }
    if (!writes(e) || e.button > 0) return;
    if (settings.tool === "text") {
      // A tap on empty paper makes a new text box there; taps on a box are its own.
      if (!(e.target as HTMLElement).closest("[data-note]")) tap.current = { x: e.clientX, y: e.clientY };
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = toPage(e);
    if (settings.tool === "eraser") {
      erasing.current = new Set();
      eraseAt(x, y);
      return;
    }
    const s: Stroke = {
      id: crypto.randomUUID(),
      tool: settings.tool,
      color: settings.tool === "highlighter" ? HIGHLIGHT : settings.color,
      size: settings.tool === "highlighter" ? HIGHLIGHT_SIZE : PEN_SIZE,
      points: [[x, y, e.pointerType === "pen" ? e.pressure || 0.5 : 0.5]],
    };
    liveRef.current = s;
    setLive(s);
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (gesture.current && fingersPan) {
        const next = gestureState();
        onPan(next.mid.x - gesture.current.mid.x, next.mid.y - gesture.current.mid.y);
        if (next.dist > 0 && gesture.current.dist > 0 && Math.abs(next.dist / gesture.current.dist - 1) > 0.02) {
          onPinch(next.dist / gesture.current.dist, next.mid.x, next.mid.y);
          gesture.current = next;
        } else {
          gesture.current = { ...next, dist: gesture.current.dist };
        }
        return;
      }
    }
    if (erasing.current) {
      const [x, y] = toPage(e);
      eraseAt(x, y);
      return;
    }
    const cur = liveRef.current;
    if (!cur) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    const added = events.map((ev) => {
      const [x, y] = toPage(ev);
      return [x, y, e.pointerType === "pen" ? ev.pressure || 0.5 : 0.5] as [number, number, number];
    });
    liveRef.current = { ...cur, points: [...cur.points, ...added] };
    if (!frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        setLive(liveRef.current);
      });
    }
  };

  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    const t = tap.current;
    tap.current = null;
    if (t && !gesture.current && Math.hypot(e.clientX - t.x, e.clientY - t.y) < TAP_SLOP) {
      const [x, y] = toPage(e);
      // Place the box so the tap lands in the middle of its first line.
      note.create(index, Math.max(0, x - 6), Math.max(0, y - 20));
    }
    touches.current.delete(e.pointerId);
    if (touches.current.size === 0) gesture.current = null;
    else if (gesture.current) gesture.current = gestureState();
    erasing.current = null;
    const cur = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (cur) onAdd(index, cur);
  };

  const cancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    touches.current.delete(e.pointerId);
    gesture.current = null;
    erasing.current = null;
    tap.current = null;
    liveRef.current = null;
    setLive(null);
  };

  const inkCursor = settings.mode === "write" ? (settings.tool === "eraser" ? "cursor-cell" : settings.tool === "text" ? "cursor-text" : "cursor-crosshair") : "";

  return (
    <div
      ref={box}
      id={`page-${index}`}
      data-page={index}
      className={`relative w-full select-none overflow-hidden rounded-xl bg-white shadow-[0_2px_0_var(--hair-strong),0_10px_30px_-18px_rgb(0_0_0/0.35)] ${inkCursor}`}
      style={{ containerType: "inline-size", aspectRatio: `${width} / ${height}`, touchAction: fingersPan ? "none" : "pan-x pan-y" }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onContextMenu={(e) => settings.mode === "write" && e.preventDefault()}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- page scans are served by our own route with auth */}
      <img
        src={src}
        alt={`Page ${index + 1}`}
        width={width}
        height={height}
        draggable={false}
        loading={index < 2 ? "eager" : "lazy"}
        className="pointer-events-none absolute inset-0 size-full"
      />
      <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
        {strokes.map((s) => (
          <InkPath key={s.id} stroke={s} />
        ))}
        {live && <InkPath stroke={live} last={false} />}
      </svg>
      {notes.map((n) => (
        <NoteBox
          key={n.id}
          note={n}
          pageWidth={width}
          pageHeight={height}
          interactive={settings.mode === "write" && settings.tool === "text"}
          editing={editingNote === n.id}
          onFocus={(id) => note.focus(index, id)}
          onBlur={(id) => note.blur(index, id)}
          onText={(id, text) => note.text(index, id, text)}
          onMove={(id, x, y, done) => note.move(index, id, x, y, done)}
          onDelete={(id) => note.remove(index, id)}
        />
      ))}
    </div>
  );
}

function InkPath({ stroke, last = true }: { stroke: Stroke; last?: boolean }) {
  const d = strokePath(stroke, last);
  return <path d={d} fill={stroke.color} opacity={stroke.tool === "highlighter" ? 0.38 : 1} />;
}
