"use client";

import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DURATION, EASE, SPRING, tween } from "@/lib/motion";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** A larger panel on desktop, for reading. */
  wide?: boolean;
  /** The content brings its own cards, so the sheet is the page colour. */
  plain?: boolean;
}

const DISMISS_OFFSET = 120;
const DISMISS_VELOCITY = 600;
const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';
const never = () => () => undefined;

/**
 * Bottom sheet on phones (drag the handle or the sheet down to dismiss), centred dialog on
 * larger screens. Escape and the backdrop close it; focus stays inside and returns on close.
 */
export function Sheet({ open, onClose, title, children, wide = false, plain = false }: SheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  const mounted = useSyncExternalStore(never, () => true, () => false);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => panelRef.current?.focus(), 10);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > DISMISS_OFFSET || info.velocity.y > DISMISS_VELOCITY) onClose();
  };
  const keepFocus = (e: ReactKeyboardEvent) => {
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0], last = items.at(-1);
    if (!first || !last) return;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
          <motion.div aria-hidden className="absolute inset-0 bg-[#06181b]/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={tween(DURATION.base)} onClick={onClose} />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            onKeyDown={keepFocus}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%", transition: { duration: DURATION.base, ease: EASE } }}
            transition={SPRING}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={onDragEnd}
            className={`relative flex w-full flex-col rounded-t-[30px] pb-[env(safe-area-inset-bottom)] shadow-float outline-none focus-visible:outline-none md:rounded-[30px] md:pb-0 ${plain ? "bg-page" : "bg-card"} ${wide ? "max-h-[92dvh] md:max-h-[90dvh] md:max-w-[760px]" : "max-h-[86dvh] md:max-h-[80dvh] md:max-w-[480px]"}`}
          >
            <div onPointerDown={(e) => drag.start(e)} className="flex touch-none justify-center pt-2.5 pb-1 md:hidden" aria-hidden>
              <span className="h-1.5 w-11 rounded-full bg-hair-strong" />
            </div>
            <header onPointerDown={(e) => drag.start(e)} className="flex touch-none items-center justify-between px-5 pt-1.5 pb-3 md:touch-auto md:pt-5">
              <h2 id={titleId} className="text-[22px] font-extrabold">
                {title}
              </h2>
              <button type="button" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} aria-label="Close" className="-mr-1.5 flex size-11 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-raised hover:text-ink">
                <X className="size-6" strokeWidth={2.5} />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
