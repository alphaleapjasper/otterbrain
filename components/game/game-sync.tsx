"use client";

import { useEffect } from "react";
import { mergeStates } from "@/lib/game/merge";
import type { GameState } from "@/lib/game/state";
import { postJson } from "@/lib/fetch-json";
import { GAME_OWNER_KEY, GAME_STORAGE_KEY, adoptGame, currentGame, flushGame, markAccountChecked, onGameChange } from "./use-game";

interface Saved {
  userId: string;
  state: GameState | null;
}

const PUSH_DELAY = 1200;

/** Joins this device's progress with the account on arrival, then saves changes as they happen. */
export function GameSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let running: Promise<void> | null = null;
    let stopped = false;

    const sync = async () => {
      const owner = localStorage.getItem(GAME_OWNER_KEY);
      const hasLocal = localStorage.getItem(GAME_STORAGE_KEY) !== null;
      // Until this browser's owner is known, ask first: the progress here may be someone else's.
      const saved = await postJson<Saved>("/api/game", { state: owner && hasLocal ? currentGame() : null });
      if (stopped) return;
      if (owner && owner !== saved.userId) {
        // A different student signed in on this device. Their own progress replaces what was here.
        localStorage.setItem(GAME_OWNER_KEY, saved.userId);
        localStorage.removeItem(GAME_STORAGE_KEY);
        const theirs = await postJson<Saved>("/api/game", { state: null });
        if (!stopped && theirs.state) adoptGame(theirs.state);
        return;
      }
      if (!owner) {
        localStorage.setItem(GAME_OWNER_KEY, saved.userId);
        // Progress made here before accounts were saved belongs to whoever signs in first.
        if (hasLocal) {
          const joined = saved.state ? mergeStates(currentGame(), saved.state) : currentGame();
          adoptGame(joined);
          await postJson<Saved>("/api/game", { state: joined });
          return;
        }
      }
      // Anything earned while the request was in flight is kept by joining again.
      if (saved.state) adoptGame(hasLocal ? mergeStates(currentGame(), saved.state) : saved.state);
    };

    const run = () => {
      timer = null;
      running = (running ?? Promise.resolve())
        .then(sync)
        // Offline or signed out: the progress is safe on this device and goes up next time.
        .catch(() => undefined)
        .finally(() => {
          // An abandoned run hasn't loaded anything, so only the live one may speak for the account.
          if (!stopped) markAccountChecked();
        });
    };
    const queue = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, PUSH_DELAY);
    };
    const onHide = () => {
      if (document.visibilityState !== "hidden" || !timer) return;
      clearTimeout(timer);
      timer = null;
      flushGame();
    };

    run();
    const off = onGameChange(queue);
    window.addEventListener("online", queue);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      off();
      window.removeEventListener("online", queue);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);
  return null;
}
