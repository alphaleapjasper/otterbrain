import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { QuizSkeleton } from "@/components/quiz/quiz-skeleton";
import { isConfigured } from "@/lib/env";
import { findUnit, nodeAt, NODES_PER_UNIT } from "@/lib/game/path";
import { RunClient } from "../../practice/run/run-client";

export const metadata: Metadata = { title: "Lesson" };

type SearchParams = PageProps<"/learn/lesson">["searchParams"];

const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) ?? "";

async function Lesson({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const unit = findUnit(one(sp.unit));
  const index = Number(one(sp.node));
  if (!unit || !Number.isInteger(index) || index < 0 || index >= NODES_PER_UNIT) redirect("/learn");
  const node = nodeAt(unit, index);
  const jump = one(sp.jump) === "1";
  const attempt = Number(one(sp.n)) || 0;
  return (
    <RunClient
      key={`${unit.id}:${index}:${attempt}`}
      attempt={attempt}
      count={node.questions}
      subject={unit.subject}
      topic={unit.topic}
      difficulty={node.difficulty}
      demo={!isConfigured()}
      lesson={{ unitId: unit.id, node: index, jump, title: jump ? `Jump test: ${unit.name}` : node.kind === "checkpoint" ? `${unit.name} checkpoint` : unit.name }}
      exitHref="/learn"
    />
  );
}

export default function LessonPage({ searchParams }: PageProps<"/learn/lesson">) {
  return (
    <Suspense fallback={<QuizSkeleton />}>
      <Lesson searchParams={searchParams} />
    </Suspense>
  );
}
