"use client";

import { GripVertical, Trash2 } from "lucide-react";
import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { LINE_HEIGHT, type TextNote } from "@/lib/papers/text-notes";

interface NoteBoxProps {
  note: TextNote;
  pageWidth: number;
  pageHeight: number;
  /** True when the text tool is on, so taps reach the box instead of drawing. */
  interactive: boolean;
  editing: boolean;
  onFocus: (id: string) => void;
  onBlur: (id: string) => void;
  onText: (id: string, text: string) => void;
  onMove: (id: string, x: number, y: number, done: boolean) => void;
  onDelete: (id: string) => void;
}

/** A typed text box sitting on the page, sized in page pixels so it scales with zoom. */
export function NoteBox({ note, pageWidth, pageHeight, interactive, editing, onFocus, onBlur, onText, onMove, onDelete }: NoteBoxProps) {
  const drag = useRef<{ x: number; y: number; nx: number; ny: number; scale: number } | null>(null);

  const startDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const page = e.currentTarget.closest("[data-page]")?.getBoundingClientRect();
    if (!page) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, nx: note.x, ny: note.y, scale: pageWidth / page.width };
  };
  const moveDrag = (e: ReactPointerEvent<HTMLButtonElement>, done = false) => {
    const d = drag.current;
    if (!d) return;
    e.stopPropagation();
    const x = Math.min(pageWidth - 20, Math.max(0, d.nx + (e.clientX - d.x) * d.scale));
    const y = Math.min(pageHeight - 20, Math.max(0, d.ny + (e.clientY - d.y) * d.scale));
    onMove(note.id, x, y, done);
    if (done) {
      drag.current = null;
      document.getElementById(`note-${note.id}`)?.focus();
    }
  };

  return (
    <div
      data-note={note.id}
      className={`absolute ${interactive || editing ? "pointer-events-auto" : "pointer-events-none"}`}
      style={{
        left: `${(note.x / pageWidth) * 100}%`,
        top: `${(note.y / pageHeight) * 100}%`,
        fontSize: `${(note.size / pageWidth) * 100}cqw`,
        lineHeight: LINE_HEIGHT,
        color: note.color,
      }}
    >
      <div className="relative">
        {/* The hidden copy gives the box its size; the textarea sits on top of it. */}
        <div aria-hidden="true" className="invisible min-w-[2ch] whitespace-pre pr-[0.4em]">
          {note.text + "\u200b"}
        </div>
        <textarea
          id={`note-${note.id}`}
          value={note.text}
          rows={1}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="Text box"
          onFocus={() => onFocus(note.id)}
          onBlur={() => onBlur(note.id)}
          onChange={(e) => onText(note.id, e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()}
          className={`absolute inset-0 size-full resize-none overflow-hidden whitespace-pre rounded-[0.15em] p-0 ${note.text ? "bg-white/85" : "bg-transparent"} font-[inherit] leading-[inherit] text-inherit [scroll-margin-block:9rem] ${
            editing ? "rounded-[0.15em] bg-white outline-none ring-2 ring-sky ring-offset-2" : interactive ? "rounded-[0.15em] outline-1 outline-offset-2 outline-dashed outline-sky/60" : "outline-none"
          }`}
        />
      </div>
      {editing && (
        <div className="absolute -top-12 left-0 flex gap-1 text-[16px]">
          <button
            type="button"
            aria-label="Move text box"
            title="Drag to move"
            onPointerDown={startDrag}
            onPointerMove={(e) => moveDrag(e)}
            onPointerUp={(e) => moveDrag(e, true)}
            onPointerCancel={(e) => moveDrag(e, true)}
            className="flex size-10 cursor-grab touch-none items-center justify-center rounded-xl bg-ink text-page shadow-float active:cursor-grabbing"
          >
            <GripVertical className="size-5" strokeWidth={2.6} />
          </button>
          <button
            type="button"
            aria-label="Delete text box"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onDelete(note.id)}
            className="flex size-10 items-center justify-center rounded-xl bg-bad text-white shadow-[0_3px_0_var(--bad-edge)]"
          >
            <Trash2 className="size-5" strokeWidth={2.6} />
          </button>
        </div>
      )}
    </div>
  );
}
