"use client";

import { useRouter } from "next/navigation";
import { Suspense, use, useEffect, useState } from "react";
import { ListChecks } from "lucide-react";
import type { Plan } from "@/lib/data/plan";
import { currentNode, pathFor } from "@/lib/game/path";
import { postJson } from "@/lib/fetch-json";
import { SUBJECTS } from "@/lib/syllabus";
import { useAccountChecked, useGame } from "@/components/game/use-game";
import { Otter } from "@/components/otter/otter";
import { Hud } from "@/components/river/hud";
import { RiverMap } from "@/components/river/river-map";
import { TodayPanel } from "@/components/river/today-panel";
import { Sheet } from "@/components/ui/sheet";

interface LearnViewProps {
  plan: Promise<Plan>;
  /** Without accounts and an AI key there is nothing to get ready. */
  live: boolean;
}

export function LearnView({ plan, live }: LearnViewProps) {
  const { state, today } = useGame();
  const router = useRouter();
  const [sheet, setSheet] = useState(false);
  const [card, setCard] = useState(false);
  const units = pathFor(state.subject, state.path);
  const next = currentNode(state.subject, state.path);
  const subjectName = SUBJECTS.find((s) => s.id === state.subject)?.name ?? "";

  // New students choose their level and goal first. A known student on a new device doesn't.
  const known = useAccountChecked() || !live;
  useEffect(() => {
    if (known && today && !state.onboarded && state.xp === 0) router.replace("/welcome");
  }, [known, router, state.onboarded, state.xp, today]);

  // Get the next lesson's questions ready while the map is open.
  const slot = next ? `${state.grade}/${next.unit.subject}/${next.unit.topic}/${next.node.difficulty}` : null;
  useEffect(() => {
    if (!live || !slot || !state.onboarded) return;
    const key = `kaki-warm:${slot}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    const [grade, subject, topic, difficulty] = slot.split("/");
    postJson("/api/quiz/warm", { grade, subject, topic, difficulty }).catch(() => undefined);
  }, [live, slot, state.onboarded]);

  return (
    <main className="relative">
      <h1 className="sr-only">{subjectName} river</h1>
      <Hud />
      <Suspense fallback={<RiverMap units={units} subject={state.subject} outfit={state.outfit} ready={today !== null} onCard={setCard} fish={0} />}>
        <MapWithFish plan={plan} units={units} subject={state.subject} outfit={state.outfit} ready={today !== null} onCard={setCard} />
      </Suspense>
      {!next && (
        <div className="flex flex-col items-center gap-2 bg-page px-6 py-14 text-center lg:pr-[392px]">
          <Otter pose="trophy" className="size-44" />
          <p className="font-display text-[26px] font-extrabold">You reached the end of the {subjectName} river</p>
          <p className="max-w-[26rem] text-ink-2">Every stone can be played again, and new questions are written each time.</p>
        </div>
      )}

      <aside className="fixed top-5 right-6 z-30 hidden max-h-[calc(100dvh-40px)] w-[344px] overflow-y-auto rounded-[28px] lg:block">
        <TodayPanel plan={plan} />
      </aside>
      <button
        type="button"
        onClick={() => setSheet(true)}
        hidden={card}
        className="fixed bottom-[calc(92px+env(safe-area-inset-bottom))] left-4 z-30 flex h-13 items-center gap-2 rounded-full bg-card px-4 font-display text-[16px] font-bold shadow-float md:bottom-6 md:left-[132px] lg:hidden [&[hidden]]:hidden"
      >
        <ListChecks className="size-5" strokeWidth={2.75} />
        Up next
      </button>
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Today" plain>
        <TodayPanel plan={plan} />
      </Sheet>
    </main>
  );
}

function MapWithFish({ plan, ...map }: { plan: Promise<Plan> } & Omit<React.ComponentProps<typeof RiverMap>, "fish">) {
  return <RiverMap {...map} fish={use(plan).due} />;
}
