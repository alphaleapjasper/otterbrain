"use client";

import { useSyncExternalStore } from "react";
import { INITIAL_STATE, parseState, type GameState } from "@/lib/game/state";
import { sgDay } from "@/lib/game/streak";

/**
 * The student's game progress. Changes are kept on this device first, so nothing waits on the
 * network, and GameSync joins them with the account's saved copy soon after.
 */
export const GAME_STORAGE_KEY = "kaki-game";
/** Whose progress this browser holds, so a second student signing in never inherits it. */
export const GAME_OWNER_KEY = "kaki-game-owner";

interface Snapshot {
  state: GameState;
  /** Singapore day, or null while rendering on the server. */
  today: string | null;
}

const SERVER_SNAPSHOT: Snapshot = { state: INITIAL_STATE, today: null };
const listeners = new Set<() => void>();
const changeListeners = new Set<() => void>();
let cache: { raw: string | null; day: string; snap: Snapshot } | null = null;

function read(): string | null {
  try {
    return window.localStorage.getItem(GAME_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getSnapshot(): Snapshot {
  const raw = read();
  const day = sgDay(new Date());
  if (cache && cache.raw === raw && cache.day === day) return cache.snap;
  const snap = { state: parseState(raw), today: day };
  cache = { raw, day, snap };
  return snap;
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === GAME_STORAGE_KEY) fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function useGame(): Snapshot {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
}

/** Read the current state outside React (event handlers). */
export function currentGame(): GameState {
  return parseState(read());
}

export function today(): string {
  return sgDay(new Date());
}

function write(next: GameState): void {
  try {
    window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the change lasts for this page only.
  }
  listeners.forEach((l) => l());
}

/** Apply a pure update, notify every subscriber and queue it for the account. */
export function updateGame(fn: (s: GameState) => GameState): GameState {
  const next = { ...fn(currentGame()), savedAt: Date.now() };
  write(next);
  changeListeners.forEach((l) => l());
  return next;
}

/** Replace the local copy with one that came back from the account. */
export function adoptGame(next: GameState): void {
  write(next);
}

/** Called after every local change (not after adopting the saved copy). */
export function onGameChange(fn: () => void): () => void {
  changeListeners.add(fn);
  return () => void changeListeners.delete(fn);
}

/** Sends the latest progress on its way even if the page is closing. */
export function flushGame(): void {
  if (!window.localStorage.getItem(GAME_OWNER_KEY) || !read()) return;
  void fetch("/api/game", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: currentGame() }), keepalive: true }).catch(() => undefined);
}

let checked = false;
const checkedListeners = new Set<() => void>();

/** The account has been asked for saved progress (or couldn't be reached). */
export function markAccountChecked(): void {
  checked = true;
  checkedListeners.forEach((l) => l());
}

/** False until then, so a student on a new phone isn't mistaken for a new student. */
export function useAccountChecked(): boolean {
  return useSyncExternalStore(
    (fn) => {
      checkedListeners.add(fn);
      return () => void checkedListeners.delete(fn);
    },
    () => checked,
    () => false,
  );
}

/** Clears this device's copy, for signing out or deleting the account. */
export function forgetGame(): void {
  try {
    window.localStorage.removeItem(GAME_STORAGE_KEY);
    window.localStorage.removeItem(GAME_OWNER_KEY);
  } catch {
    // Nothing stored.
  }
  listeners.forEach((l) => l());
}
