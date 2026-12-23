import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MarkingView } from "@/components/papers/marking-view";
import { loadSavedPaper } from "@/lib/data/papers";
import { publicPaper } from "@/lib/papers/catalog";

export const metadata: Metadata = { title: "Paper results" };

type SearchParams = PageProps<"/papers/results">["searchParams"];
const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) ?? "";

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const attemptId = one(sp.attempt);
  const paper = await publicPaper(one(sp.paper));
  if (!paper || !/^[0-9a-f-]{36}$/.test(attemptId)) redirect("/papers");
  const saved = await loadSavedPaper(paper.id, attemptId);
  return <MarkingView key={attemptId} paper={paper} attemptId={attemptId} saved={saved} />;
}

export default function ResultsPage({ searchParams }: PageProps<"/papers/results">) {
  return (
    <Suspense>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}
