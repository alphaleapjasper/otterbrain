"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Check, Settings } from "lucide-react";
import { useState } from "react";
import { BadgeMedal } from "@/components/game/badge-medal";
import { updateGame, useGame } from "@/components/game/use-game";
import { Otter, OtterFace } from "@/components/otter/otter";
import { Prop } from "@/components/ui/prop";
import { Sheet } from "@/components/ui/sheet";
import { BADGES, type Badge } from "@/lib/game/badges";
import { CLOSET, isAccessory, type ClosetItem, type OtterAccessory } from "@/lib/game/closet";
import { buy, streakNow, wear } from "@/lib/game/state";
import { MAX_FREEZES } from "@/lib/game/streak";
import { levelProgress } from "@/lib/game/xp";
import { BOUNCE_IN, POP } from "@/lib/motion";
import { play } from "@/lib/sfx";

const OUTFITS = CLOSET.filter((i): i is ClosetItem & { id: Exclude<OtterAccessory, "none"> } => isAccessory(i.id));
const FREEZE = CLOSET.find((i) => i.id === "freeze");

export function MeView() {
  const { state, today } = useGame();
  const [trying, setTrying] = useState<OtterAccessory | null>(null);
  const [badge, setBadge] = useState<Badge | null>(null);
  const { level, into, needed } = levelProgress(state.xp);
  const shown = trying ?? state.outfit;
  const item = trying && trying !== "none" ? OUTFITS.find((o) => o.id === trying) : undefined;
  const owned = item ? state.owned.includes(item.id) : true;
  const earned = BADGES.filter((b) => state.badges.includes(b.id)).length;

  const pick = (id: OtterAccessory) => {
    play("tap");
    if (id === "none" || state.owned.includes(id)) {
      updateGame((s) => wear(s, id));
      setTrying(null);
    } else setTrying(id);
  };
  const purchase = (id: ClosetItem["id"]) => {
    updateGame((s) => {
      const res = buy(s, id);
      return res.ok ? res.state : s;
    });
    play("reward");
    setTrying(null);
  };

  return (
    <main className="mx-auto w-full max-w-[1180px] px-5 pt-5 pb-16 md:px-10 md:pt-9">
      <div className="flex items-center justify-between">
        <h1 className="text-[40px] leading-none font-black md:text-[56px]">Me</h1>
        <Link href="/settings" className="flex h-12 items-center gap-2 rounded-full px-4 font-display text-[17px] font-bold text-ink-2 hover:bg-raised hover:text-ink">
          <Settings className="size-5.5" strokeWidth={2.5} />
          Settings
        </Link>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.05fr_1fr]">
        <section className="relative flex min-h-[400px] flex-col justify-end overflow-hidden rounded-[32px] bg-day lg:min-h-[520px]" aria-label="Kaki">
          <span className="absolute inset-x-0 bottom-0 h-[34%] bg-[#8ccf6d] dark:bg-[#24493f]" />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={shown} initial={{ scale: 0.92, y: 12, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ opacity: 0 }} transition={BOUNCE_IN} className="absolute inset-x-0 top-3 flex justify-center lg:top-6">
              <Otter pose="proud" accessory={shown} priority className="size-[330px] lg:size-[430px]" label="Kaki in the outfit you picked" />
            </motion.div>
          </AnimatePresence>
          <div className="relative p-3">
            <AnimatePresence mode="wait" initial={false}>
              {item && !owned ? (
                <motion.div key="buy" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }} transition={POP} className="flex items-center gap-3 rounded-[24px] bg-card p-3 pl-5 shadow-float">
                  <span className="min-w-0 flex-1 font-display text-[19px] leading-tight font-extrabold">{item.name}</span>
                  <button type="button" onClick={() => setTrying(null)} className="h-12 rounded-full px-3 font-display text-[16px] font-bold text-ink-2">
                    Not now
                  </button>
                  <button type="button" onClick={() => purchase(item.id)} disabled={state.shells < item.price} className="btn-3d h-12 px-4 text-[17px] tabular-nums">
                    <Prop name="shell" className="size-7" /> {item.price}
                  </button>
                </motion.div>
              ) : (
                <motion.dl key="stats" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }} transition={POP} className="grid grid-cols-3 rounded-[24px] bg-card py-4 text-center shadow-float">
                  <Fact label="Level" value={level} />
                  <Fact label="Day streak" value={streakNow(state, today)} />
                  <Fact label="Total XP" value={state.xp} />
                </motion.dl>
              )}
            </AnimatePresence>
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <section className="panel p-6" aria-labelledby="level-h">
            <div className="flex items-baseline justify-between">
              <h2 id="level-h" className="text-[22px] font-extrabold">
                Level {level}
              </h2>
              <span className="text-[15px] text-ink-2 tabular-nums">
                {needed - into} XP to level {level + 1}
              </span>
            </div>
            <div className="mt-3 h-4 overflow-hidden rounded-full bg-raised">
              <motion.div className="h-full rounded-full bg-sun" initial={false} animate={{ width: `${(into / needed) * 100}%` }} transition={BOUNCE_IN} />
            </div>
          </section>

          <section className="panel flex-1 p-6" aria-labelledby="closet-h">
            <div className="flex items-center justify-between">
              <h2 id="closet-h" className="text-[22px] font-extrabold">
                Otter closet
              </h2>
              <span className="flex items-center gap-1 font-display text-[20px] font-extrabold tabular-nums" aria-label={`${state.shells} shells`}>
                <Prop name="shell" className="size-8" /> {state.shells}
              </span>
            </div>
            <ul className="mt-4 grid grid-cols-3 gap-2.5">
              {(["none", ...OUTFITS.map((o) => o.id)] as OtterAccessory[]).map((id) => {
                const o = OUTFITS.find((x) => x.id === id);
                const has = id === "none" || state.owned.includes(id);
                const on = shown === id;
                return (
                  <li key={id}>
                    <button type="button" aria-pressed={on} onClick={() => pick(id)} aria-label={`${o?.name ?? "No outfit"}${has ? "" : `, ${o?.price} shells`}`} className={`relative flex w-full flex-col items-center rounded-[20px] px-1 pt-2 pb-2.5 transition-colors ${on ? "bg-sun-soft" : "bg-raised hover:bg-sun-soft"}`}>
                      <OtterFace accessory={id} className="size-20" />
                      <span className="mt-1 flex h-6 items-center gap-0.5 font-display text-[15px] font-bold tabular-nums">
                        {has ? state.outfit === id ? <Check className="size-5 text-accent-text" strokeWidth={3.5} aria-label="Wearing" /> : "Wear" : (<><Prop name="shell" className="size-5.5" /> {o?.price}</>)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {FREEZE && (
              <div className="mt-3 flex items-center gap-3 rounded-[20px] bg-sky-soft p-2.5 pr-3">
                <Prop name="freeze" className="size-12" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[17px] leading-tight font-bold">Streak freeze</span>
                  <span className="text-[14px] text-ink-2">Keeps your streak on a day you miss. You have {state.streak.freezes}.</span>
                </span>
                <button type="button" onClick={() => purchase("freeze")} disabled={state.shells < FREEZE.price || state.streak.freezes >= MAX_FREEZES} className="btn-3d h-11 px-3 text-[16px] tabular-nums">
                  {state.streak.freezes >= MAX_FREEZES ? "Full" : (<><Prop name="shell" className="size-6" /> {FREEZE.price}</>)}
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      <section className="mt-10" aria-labelledby="badges-h">
        <h2 id="badges-h" className="text-[28px] font-extrabold">
          Badges <span className="text-ink-3 tabular-nums">{earned}/{BADGES.length}</span>
        </h2>
        <ul className="mt-5 grid grid-cols-3 gap-x-2 gap-y-6 sm:grid-cols-5 lg:grid-cols-7">
          {BADGES.map((b) => (
            <li key={b.id}>
              <button type="button" onClick={() => setBadge(b)} className="flex w-full flex-col items-center gap-2 rounded-[20px] text-center transition-transform hover:-translate-y-1">
                <BadgeMedal badge={b} earned={state.badges.includes(b.id)} size={92} />
                <span className={`font-display text-[15px] leading-tight font-bold ${state.badges.includes(b.id) ? "" : "text-ink-3"}`}>{b.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Sheet open={badge !== null} onClose={() => setBadge(null)} title={badge?.name ?? ""}>
        {badge && (
          <div className="flex flex-col items-center gap-4 pb-3 text-center">
            <BadgeMedal badge={badge} earned={state.badges.includes(badge.id)} size={168} />
            <p className="text-[19px]">{badge.description}</p>
            <p className="font-display text-[17px] font-bold text-ink-2">{state.badges.includes(badge.id) ? "You earned this one." : "Not yet."}</p>
          </div>
        )}
      </Sheet>
    </main>
  );
}

function Fact({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[14px] text-ink-2">{label}</dt>
      <dd className="font-display text-[26px] leading-tight font-black tabular-nums">{value}</dd>
    </div>
  );
}
