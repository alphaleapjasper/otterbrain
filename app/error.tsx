"use client";

import { useEffect } from "react";
import { Otter } from "@/components/otter/otter";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Page failed", error.digest ?? error.message);
  }, [error]);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 px-6 pb-12 text-center">
      <Otter pose="oops" priority className="size-56" />
      <h1 className="text-[34px] leading-none font-black">Something went wrong on our side</h1>
      <p className="mt-1 max-w-[26rem] text-[17px] leading-[26px] text-ink-2">Your progress is safe. Try again, and if it keeps happening, come back in a little while.</p>
      <button type="button" onClick={reset} className="btn-3d mt-5 h-14 px-7 text-[18px]">
        Try again
      </button>
    </main>
  );
}
