import type { Metadata } from "next";
import { Suspense } from "react";
import { QuizSkeleton } from "@/components/quiz/quiz-skeleton";
import { isConfigured } from "@/lib/env";
import { RunClient } from "./run-client";

export const metadata: Metadata = { title: "Practice" };

const PRACTICE_QUESTIONS = 8;

type SearchParams = PageProps<"/practice/run">["searchParams"];

const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) ?? "";

async function Run({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return (
    <RunClient
      key={one(sp.n)}
      attempt={Number(one(sp.n)) || 0}
      subject={one(sp.subject)}
      topic={one(sp.topic)}
      difficulty={one(sp.difficulty)}
      count={PRACTICE_QUESTIONS}
      demo={!isConfigured()}
    />
  );
}

export default function RunPage({ searchParams }: PageProps<"/practice/run">) {
  return (
    <Suspense fallback={<QuizSkeleton />}>
      <Run searchParams={searchParams} />
    </Suspense>
  );
}
