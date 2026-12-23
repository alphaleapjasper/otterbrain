import "server-only";
import { isConfigured } from "@/lib/env";
import { catalog } from "@/lib/papers/catalog";
import { scorePaper, type MarkResult, type PaperScore } from "@/lib/papers/marking";
import { createUserClient } from "@/lib/supabase/server";

/** A marked paper as the account remembers it: marks and feedback, but no handwriting. */
export interface SavedPaper {
  results: Record<string, MarkResult>;
  score: PaperScore;
  seconds: number;
}

/** Readable only by its owner: both tables are limited by row-level security. */
export async function loadSavedPaper(paperId: string, attemptId: string): Promise<SavedPaper | null> {
  if (!isConfigured()) return null;
  const supabase = await createUserClient();
  const [{ data: attempt }, { data: marks }, manifest] = await Promise.all([
    supabase.from("paper_attempts").select("paper_id, seconds, finished_at").eq("id", attemptId).maybeSingle(),
    supabase.from("paper_marks").select("q, result").eq("attempt_id", attemptId),
    catalog.manifest(paperId),
  ]);
  if (!attempt?.finished_at || attempt.paper_id !== paperId || !manifest) return null;
  const results = Object.fromEntries((marks ?? []).map((m) => [String(m.q), m.result as MarkResult]));
  return { results, score: scorePaper(manifest.questions, manifest.sections, Object.values(results)), seconds: Number(attempt.seconds ?? 0) };
}
