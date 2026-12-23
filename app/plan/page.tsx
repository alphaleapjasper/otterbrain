import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Otter } from "@/components/otter/otter";
import { billingEnabled, freeLimits, fullLimits, isPaid } from "@/lib/billing/plan";
import { planPrices, type PlanPrice } from "@/lib/billing/stripe";
import { BRAND } from "@/lib/brand";
import { isConfigured } from "@/lib/env";
import { createUserClient, getUser } from "@/lib/supabase/server";
import { ManageButton, PayButtons } from "./plan-buttons";

export const metadata: Metadata = { title: "Plans" };

const papers = (n: number) => `${n} marked ${n === 1 ? "paper" : "papers"}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-SG", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Singapore" });

interface Subscription {
  status: string;
  renews_at: string | null;
  cancelling: boolean;
}

async function currentPlan(): Promise<{ signedIn: boolean; plan: Subscription | null }> {
  if (!isConfigured()) return { signedIn: false, plan: null };
  const supabase = await createUserClient();
  const user = await getUser(supabase);
  if (!user) return { signedIn: false, plan: null };
  const { data, error } = await supabase.from("subscriptions").select("status, renews_at, cancelling").eq("user_id", user.id).maybeSingle();
  if (error) console.error("read plan failed", error.message);
  return { signedIn: true, plan: data };
}

async function Plans() {
  await connection();
  if (!billingEnabled()) return <p className="mt-6 text-[19px] leading-[30px] text-ink-2">Everything is included on this copy of {BRAND.name}. There’s nothing to pay.</p>;
  const [{ signedIn, plan }, prices] = await Promise.all([
    currentPlan(),
    planPrices().catch((e: unknown): PlanPrice[] => {
      console.error("read prices failed", e instanceof Error ? e.message : e);
      return [];
    }),
  ]);
  const free = freeLimits();
  const full = fullLimits();
  const paid = isPaid(plan?.status);
  return (
    <div className="mt-8 grid items-start gap-4 md:grid-cols-[1fr_1.25fr]">
      <section className="panel p-6 md:p-7">
        <h2 className="text-[28px] font-black">Free</h2>
        <Included items={["Every lesson, with missed questions brought back", `${free.ai} AI requests a day`, `${papers(free.papers)} a week`, "Weekly report for parents"]} />
        {!signedIn && (
          <Link href="/learn" prefetch={false} className="btn-3d is-ghost mt-6 h-14 w-full text-[18px]">
            Start free
          </Link>
        )}
      </section>
      <section className="rounded-[28px] bg-sun-soft p-6 md:p-7">
        <h2 className="text-[28px] font-black">Family</h2>
        <Included items={["Everything in Free", `${full.ai} AI requests a day`, `${papers(full.papers)} a day`]} />
        {paid ? (
          <>
            <p className="mt-6 text-[17px] font-semibold">
              {plan?.status === "past_due" ? "The last payment didn’t go through. Please check the card." : plan?.renews_at ? `${plan.cancelling ? "Ends" : "Renews"} on ${day(plan.renews_at)}` : "This is your plan"}
            </p>
            <ManageButton />
          </>
        ) : prices.length ? (
          <PayButtons prices={prices} signedIn={signedIn} />
        ) : (
          <p className="mt-6 text-[17px] font-semibold">Prices can’t be loaded right now. Please try again in a moment.</p>
        )}
      </section>
    </div>
  );
}

function Included({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-[17px] leading-[26px] marker:text-accent">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}

export default function PlanPage() {
  return (
    <main className="mx-auto w-full max-w-[860px] px-5 pt-6 pb-20 md:px-8 md:pt-10">
      <Link href="/" className="inline-flex items-center gap-3 font-display text-[24px] font-black">
        <Logo className="size-11" />
        {BRAND.name}
      </Link>
      <div className="mt-8 flex items-end justify-between gap-4">
        <h1 className="pb-3 text-[44px] leading-[0.96] font-black md:text-[60px]">Plans</h1>
        <Otter pose="proud" className="-mb-6 size-36 shrink-0 md:size-48" />
      </div>
      <Suspense fallback={<div className="h-80" aria-busy="true" />}>
        <Plans />
      </Suspense>
    </main>
  );
}
