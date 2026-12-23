import type { Stroke } from "./crop";
import type { TextNote } from "./text-notes";
import { hasAnswer, type Answer, type MarkResult, type PaperScore } from "./marking";

export type AttemptStatus = "working" | "marking" | "done";

/** One go at a paper, kept on this device. Ink never leaves it. */
export interface Attempt {
  id: string;
  paperId: string;
  /** Set when accounts are on and the server tracks this attempt. */
  serverId?: string;
  startedAt: number;
  /** Time spent working, paused while the tab is hidden. */
  elapsedMs: number;
  status: AttemptStatus;
  answers: Record<string, Answer>;
  strokes: Record<number, Stroke[]>;
  /** Typed text boxes per page (missing in attempts saved before text boxes existed). */
  texts?: Record<number, TextNote[]>;
  results: Record<string, MarkResult>;
  /** Questions with writing in their box, for the library's progress line. */
  written?: number;
  /** Question crops sent for marking, kept for the review screen. */
  crops: Record<string, string>;
  submittedAt?: number;
  score?: PaperScore;
  xpAwarded?: boolean;
}

export function newAttempt(paperId: string, now: number, id: string): Attempt {
  return { id, paperId, startedAt: now, elapsedMs: 0, status: "working", answers: {}, strokes: {}, texts: {}, results: {}, crops: {} };
}

export function answeredCount(attempt: Pick<Attempt, "answers">): number {
  return Object.values(attempt.answers).filter(hasAnswer).length;
}

/** Small per-paper summary for the library, kept in localStorage so it can be read synchronously. */
export interface PaperSummary {
  activeAttemptId?: string;
  answered?: number;
  bestPercent?: number;
  lastDoneAttemptId?: string;
}
export type Summaries = Record<string, PaperSummary>;

export function summarise(prev: Summaries, attempt: Attempt): Summaries {
  const cur = prev[attempt.paperId] ?? {};
  if (attempt.status === "done" && attempt.score) {
    return {
      ...prev,
      [attempt.paperId]: {
        bestPercent: Math.max(cur.bestPercent ?? 0, attempt.score.percent),
        lastDoneAttemptId: attempt.id,
      },
    };
  }
  return { ...prev, [attempt.paperId]: { ...cur, activeAttemptId: attempt.id, answered: attempt.written ?? answeredCount(attempt) } };
}

// ---------- IndexedDB (browser only) ----------

const DB = "kaki-papers";
const STORE = "attempts";
const SUMMARY_KEY = "kaki-paper-summaries";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: "id" });
      store.createIndex("paperId", "paperId");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
  });
}

export const getAttempt = (id: string): Promise<Attempt | undefined> =>
  tx<Attempt | undefined>("readonly", (s) => s.get(id) as IDBRequest<Attempt | undefined>);

/** This device's own copy of a paper the account knows by its server id. */
export async function getAttemptByServerId(paperId: string, serverId: string): Promise<Attempt | undefined> {
  const all = await tx<Attempt[]>("readonly", (s) => s.index("paperId").getAll(paperId) as IDBRequest<Attempt[]>);
  return all.find((a) => a.serverId === serverId);
}

export async function saveAttempt(attempt: Attempt): Promise<void> {
  await tx("readwrite", (s) => s.put(attempt));
  writeSummaries(summarise(readSummaries(), attempt));
}

// ---------- summaries (sync) ----------

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: Summaries = {};

export function readSummaries(): Summaries {
  if (typeof localStorage === "undefined") return {};
  const raw = localStorage.getItem(SUMMARY_KEY);
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    cached = parsed && typeof parsed === "object" ? (parsed as Summaries) : {};
  } catch {
    cached = {};
  }
  return cached;
}

function writeSummaries(next: Summaries): void {
  try {
    localStorage.setItem(SUMMARY_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the library just won't show progress.
  }
  listeners.forEach((l) => l());
}

export function subscribeSummaries(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === SUMMARY_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: Summaries = {};
export const serverSummaries = (): Summaries => EMPTY;
