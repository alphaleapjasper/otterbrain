"use client";

import { useCallback, useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY as KEY } from "@/lib/theme-boot";

export type ThemeChoice = "system" | "light" | "dark";
const EVENT = "themechange";

function read(): ThemeChoice {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" ? v : "system";
}

function subscribe(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
}

export function useTheme(): { theme: ThemeChoice; setTheme: (t: ThemeChoice) => void } {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as ThemeChoice);
  const setTheme = useCallback((t: ThemeChoice) => {
    if (t === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, t);
    const swap = () => applyTheme(t);
    // Crossfade the whole page between themes where supported.
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      doc.startViewTransition(swap);
    } else swap();
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return { theme, setTheme };
}
