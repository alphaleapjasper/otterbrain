import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyPage } from "@/components/ui/empty-page";
import { loadProgress } from "@/lib/data/progress";
import { isConfigured } from "@/lib/env";
import { ProgressView } from "./progress-view";

export const metadata: Metadata = { title: "Progress" };

async function Progress() {
  if (!isConfigured()) {
    return <EmptyPage pose="proud" heading="Progress is saved with an account" body="Once sign-in is connected, every topic and paper shows up here." action={{ href: "/practice", label: "Try a practice set" }} />;
  }
  const data = await loadProgress();
  if (data.topics.length === 0 && data.papers.length === 0) {
    return <EmptyPage pose="wave" heading="Your progress starts with one lesson" body="Finish a set and you’ll see which topics are strong and which need another go." action={{ href: "/learn", label: "Go to the river" }} />;
  }
  return <ProgressView data={data} />;
}

export default function ProgressPage() {
  return (
    <Suspense fallback={<div className="h-dvh" aria-busy="true" />}>
      <Progress />
    </Suspense>
  );
}
