"use client";

import { useCallback, useRef, useState } from "react";
import { TutorError, type ChatImage, type ChatMessage, type TutorErrorKind, type TutorTransport } from "@/lib/tutor/types";

export interface ChatErrorState {
  kind: TutorErrorKind;
  message: string;
}

export interface TutorChat {
  messages: readonly ChatMessage[];
  streamingId: string | null;
  error: ChatErrorState | null;
  send: (text: string, image?: ChatImage) => void;
  stop: () => void;
  retry: () => void;
  reset: () => void;
}

const newId = () => crypto.randomUUID();

function toErrorState(e: unknown): ChatErrorState {
  if (e instanceof TutorError) return { kind: e.kind, message: e.message };
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { kind: "offline", message: "You're offline. Your question is saved, so try again when you're back." };
  }
  return { kind: "server", message: "Something went wrong on our side. Try again in a moment." };
}

export function useTutorChat(transport: TutorTransport, initial: readonly ChatMessage[] = []): TutorChat {
  const [messages, setMessages] = useState<readonly ChatMessage[]>(initial);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [error, setError] = useState<ChatErrorState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (history: readonly ChatMessage[]) => {
      const reply: ChatMessage = { id: newId(), role: "assistant", text: "" };
      const controller = new AbortController();
      abortRef.current = controller;
      setError(null);
      setMessages([...history, reply]);
      setStreamingId(reply.id);
      try {
        await transport({
          messages: history,
          signal: controller.signal,
          onDelta: (chunk) =>
            setMessages((prev) => prev.map((m) => (m.id === reply.id ? { ...m, text: m.text + chunk } : m))),
        });
      } catch (e) {
        if (!(e instanceof DOMException && e.name === "AbortError")) {
          setError(toErrorState(e));
          // Drop an empty reply so retry starts clean.
          setMessages((prev) => prev.filter((m) => !(m.id === reply.id && m.text === "")));
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStreamingId(null);
      }
    },
    [transport],
  );

  const send = useCallback(
    (text: string, image?: ChatImage) => {
      const trimmed = text.trim();
      if ((!trimmed && !image) || abortRef.current) return;
      const userMsg: ChatMessage = { id: newId(), role: "user", text: trimmed, image };
      void run([...messages, userMsg]);
    },
    [messages, run],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const retry = useCallback(() => {
    if (abortRef.current) return;
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    const upTo = messages.slice(0, messages.indexOf(lastUser) + 1);
    void run(upTo);
  }, [messages, run]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
  }, []);

  return { messages, streamingId, error, send, stop, retry, reset };
}
