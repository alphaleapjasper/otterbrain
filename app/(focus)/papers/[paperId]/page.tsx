import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Workspace } from "@/components/papers/workspace";
import { catalog, publicPaper } from "@/lib/papers/catalog";

/** Papers with content are known ahead of time, so their pages can be prerendered. */
export async function generateStaticParams(): Promise<{ paperId: string }[]> {
  const list = await catalog.list();
  return list.filter((p) => p.available).map((p) => ({ paperId: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/papers/[paperId]">): Promise<Metadata> {
  const paper = await publicPaper((await params).paperId);
  return { title: paper ? `${paper.school} ${paper.exam} ${paper.year}` : "Paper" };
}

async function Desk({ params }: { params: PageProps<"/papers/[paperId]">["params"] }) {
  const paper = await publicPaper((await params).paperId);
  if (!paper || !paper.available) notFound();
  return <Workspace paper={paper} />;
}

export default function PaperPage({ params }: PageProps<"/papers/[paperId]">) {
  return (
    <Suspense>
      <Desk params={params} />
    </Suspense>
  );
}
