"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorCode, postJson } from "@/lib/fetch-json";
import { getAttempt, getAttemptByServerId, newAttempt, saveAttempt, type Attempt } from "@/lib/papers/attempt-store";
import { hasInkIn } from "@/lib/papers/crop";
import { typedIn } from "@/lib/papers/text-notes";
import { scorePaper, type MarkResult, type PaperScore } from "@/lib/papers/marking";
import { base64Of, renderQuestionCrop } from "@/lib/papers/render-crop";
import type { PublicPaper, PublicQuestion } from "@/lib/papers/schema";
import type { SavedPaper } from "@/lib/data/papers";
import { applyPaper, type PaperEvents } from "@/lib/game/state";
import { currentGame, today, updateGame } from "../game/use-game";

export type MarkingPhase = "loading" | "missing" | "marking" | "stuck" | "limit" | "done";

const CONCURRENCY = 3;
const RETRIES = 2;

/** Loads a handed-in attempt and marks every question, saving results as they arrive. */
export function useMarking(paper: PublicPaper, attemptId: string, saved: SavedPaper | null) {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [phase, setPhase] = useState<MarkingPhase>("loading");
  const [message, setMessage] = useState("");
  const [events, setEvents] = useState<PaperEvents | null>(null);
  const running = useRef(false);
  /** Why the last question failed, to show when marking pauses. */
  const lastError = useRef("");
  const latest = useRef<Attempt | null>(null);

  const commit = useCallback((fn: (a: Attempt) => Attempt) => {
    if (!latest.current) return;
    const next = fn(latest.current);
    latest.current = next;
    setAttempt(next);
    void saveAttempt(next).catch((e) => console.error("Saving marks failed", e));
  }, []);

  const finish = useCallback(async () => {
    const a = latest.current!;
    let score: PaperScore = scorePaper(paper.questions, paper.sections, Object.values(a.results));
    try {
      const res = await postJson<{ score: PaperScore | null }>(`/api/papers/attempts/${a.serverId ?? "demo"}/finish`, {
        paperId: paper.id,
        seconds: Math.round(a.elapsedMs / 1000),
      });
      if (res.score) score = res.score;
    } catch (e) {
      console.error("Finishing the paper failed; using the local score", e);
    }
    if (!a.xpAwarded) {
      let ev: PaperEvents | null = null;
      updateGame((s) => {
        const applied = applyPaper(s, { marksAwarded: score.awarded, percent: score.percent, questions: paper.questions.length, attempted: Object.values(a.results).filter((r) => r.verdict !== "blank").length }, today());
        ev = applied.events;
        return applied.state;
      });
      setEvents(ev);
    }
    commit((x) => ({ ...x, status: "done", score, xpAwarded: true }));
    setPhase("done");
  }, [commit, paper]);

  const markOne = useCallback(
    async (q: PublicQuestion): Promise<boolean> => {
      const a = latest.current!;
      const strokes = a.strokes[q.page] ?? [];
      const notes = a.texts?.[q.page] ?? [];
      const { width, height } = paper.pages[q.page];
      const typed = typedIn(notes, q.box, width, height);
      // Text typed into boxes on the page counts as the typed answer.
      const answer = typed ? { ...a.answers[q.n], text: typed } : a.answers[q.n];
      const inked = typed !== "" || hasInkIn(strokes, q.box, width, height);
      // Drawn fresh for every unmarked question, so a retry picks up corrected question boxes.
      const crop = await renderQuestionCrop(paper, q, strokes, notes);
      commit((x) => ({ ...x, crops: { ...x.crops, [q.n]: crop } }));
      for (let tries = 0; tries <= RETRIES; tries++) {
        try {
          const result = await postJson<MarkResult>(`/api/papers/attempts/${a.serverId ?? "demo"}/mark`, {
            paperId: paper.id,
            n: q.n,
            answer,
            // Only questions with writing are sent as pictures; the rest are blank and need no AI.
            ...(inked ? { image: base64Of(crop) } : {}),
          });
          commit((x) => ({ ...x, results: { ...x.results, [q.n]: result } }));
          return true;
        } catch (e) {
          lastError.current = e instanceof Error ? e.message : "";
          if (["bad_request", "not_found", "unauthenticated"].includes(errorCode(e) ?? "")) {
            console.error(`Question ${q.n} can't be marked`, e);
            return false;
          }
          await new Promise((r) => setTimeout(r, 800 * (tries + 1)));
        }
      }
      return false;
    },
    [commit, paper],
  );

  const run = useCallback(async () => {
    if (running.current || !latest.current) return;
    running.current = true;
    setPhase("marking");
    try {
      if (!latest.current.serverId) {
        try {
          const started = await postJson<{ attemptId: string }>("/api/papers/attempts", { paperId: paper.id });
          commit((x) => ({ ...x, serverId: started.attemptId }));
        } catch (e) {
          if (errorCode(e) === "rate_limited") {
            setMessage(e instanceof Error ? e.message : "");
            setPhase("limit");
            return;
          }
          throw e;
        }
      }
      const queue = paper.questions.filter((q) => !latest.current!.results[q.n]);
      let failed = 0;
      lastError.current = "";
      const worker = async () => {
        for (let q = queue.shift(); q; q = queue.shift()) {
          if (!(await markOne(q))) failed += 1;
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));
      if (failed) {
        const which = `${failed} ${failed === 1 ? "question" : "questions"} with your writing couldn't be marked yet.`;
        setMessage(lastError.current ? `${which} ${lastError.current}` : which);
        setPhase("stuck");
        return;
      }
      await finish();
    } catch (e) {
      console.error("Marking stopped", e);
      setMessage("Kaki lost the connection while marking.");
      setPhase("stuck");
    } finally {
      running.current = false;
    }
  }, [commit, finish, markOne, paper]);

  useEffect(() => {
    let cancelled = false;
    getAttempt(attemptId)
      .then((a) => a ?? getAttemptByServerId(paper.id, attemptId))
      .then((a) => {
        if (cancelled) return;
        if (!a && saved) {
          // Done on another device: the marks and feedback come from the account.
          setAttempt({ ...newAttempt(paper.id, 0, attemptId), serverId: attemptId, status: "done", elapsedMs: saved.seconds * 1000, results: saved.results, score: saved.score, xpAwarded: true });
          setPhase("done");
          return;
        }
        if (!a || a.paperId !== paper.id) {
          setPhase("missing");
          return;
        }
        latest.current = a;
        setAttempt(a);
        if (a.status === "done") setPhase("done");
        else if (a.status === "marking") void run();
        else setPhase("missing");
      })
      .catch(() => !cancelled && setPhase("missing"));
    return () => {
      cancelled = true;
    };
  }, [attemptId, paper.id, run, saved]);

  /** Lets the student go back to the paper when marking can't start (e.g. the daily limit). */
  const reopen = useCallback(() => commit((x) => ({ ...x, status: "working", submittedAt: undefined })), [commit]);

  return { attempt, phase, message, events, retry: run, reopen, game: currentGame };
}
