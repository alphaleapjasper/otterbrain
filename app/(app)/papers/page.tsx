import type { Metadata } from "next";
import { Suspense } from "react";
import { LibraryView } from "@/components/papers/library-view";
import { catalog } from "@/lib/papers/catalog";

export const metadata: Metadata = { title: "Papers" };

async function Library() {
  const papers = await catalog.list();
  return <LibraryView papers={papers} />;
}

export default function PapersPage() {
  return (
    <Suspense>
      <Library />
    </Suspense>
  );
}
