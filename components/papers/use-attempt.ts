"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getAttempt, newAttempt, readSummaries, saveAttempt, type Attempt } from "@/lib/papers/attempt-store";

export type AttemptLoad =
  | { status: "loading" }
  | { status: "ready"; attempt: Attempt }
  | { status: "moved"; attempt: Attempt }
  | { status: "error" };

const SAVE_DELAY = 400;

/**
 * Loads the attempt named in the URL (or the paper's unfinished one), or starts
 * a new one. Changes are written to IndexedDB shortly after they happen.
 */
export function useAttempt(paperId: string, requestedId: string | null) {
  const [load, setLoad] = useState<AttemptLoad>({ status: "loading" });
  const latest = useRef<Attempt | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const id = requestedId ?? readSummaries()[paperId]?.activeAttemptId;
        const found = id ? await getAttempt(id) : undefined;
        if (cancelled) return;
        if (found && found.paperId === paperId) {
          latest.current = found;
          setLoad(found.status === "working" ? { status: "ready", attempt: found } : { status: "moved", attempt: found });
          return;
        }
        const fresh = newAttempt(paperId, Date.now(), crypto.randomUUID());
        await saveAttempt(fresh);
        if (cancelled) return;
        latest.current = fresh;
        setLoad({ status: "ready", attempt: fresh });
      } catch (e) {
        console.error("Could not open the paper attempt", e);
        if (!cancelled) setLoad({ status: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [paperId, requestedId]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (latest.current) await saveAttempt(latest.current).catch((e) => console.error("Autosave failed", e));
  }, []);

  const update = useCallback(
    (fn: (a: Attempt) => Attempt) => {
      // Applied to the ref synchronously so an immediate flush() saves it.
      if (!latest.current || latest.current.status !== "working") return;
      const next = fn(latest.current);
      latest.current = next;
      setLoad({ status: "ready", attempt: next });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY);
    },
    [flush],
  );

  // Save before the tab goes away.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && void flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      void flush();
    };
  }, [flush]);

  return { load, update, flush };
}

/** Counts working time while the tab is visible, starting from what was saved. */
export function useWorkingTime(startMs: number | null, onTick: (ms: number) => void): number {
  const [ms, setMs] = useState(startMs ?? 0);
  const base = useRef<{ at: number; ms: number } | null>(null);

  useEffect(() => {
    if (startMs === null) return;
    base.current = { at: performance.now(), ms: startMs };
    const tick = () => {
      if (!base.current) return;
      if (document.visibilityState === "hidden") {
        base.current = { at: performance.now(), ms: base.current.ms };
        return;
      }
      const now = base.current.ms + (performance.now() - base.current.at);
      base.current = { at: performance.now(), ms: now };
      setMs(now);
      onTick(now);
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
    // onTick is intentionally read fresh through the closure each second.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startMs === null]);

  return ms;
}

export function formatClock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
