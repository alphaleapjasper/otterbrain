"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PlanPrice } from "@/lib/billing/stripe";
import { postJson } from "@/lib/fetch-json";

/** Asks the server for a Stripe page, then goes there. */
function useStripePage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = async (path: string, body: unknown) => {
    setBusy(true);
    setError(null);
    try {
      const { url } = await postJson<{ url: string }>(path, body);
      window.location.assign(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The payment page didn’t open. Please try again.");
      setBusy(false);
    }
  };
  return { busy, error, open };
}

function Problem({ text }: { text: string | null }) {
  return text ? <p role="alert" className="mt-3 text-[16px] font-semibold text-bad-text">{text}</p> : null;
}

export function PayButtons({ prices, signedIn }: { prices: readonly PlanPrice[]; signedIn: boolean }) {
  const router = useRouter();
  const { busy, error, open } = useStripePage();
  return (
    <div className="mt-6 flex flex-col gap-3">
      {prices.map((p, i) => (
        <button key={p.period} type="button" disabled={busy} onClick={() => (signedIn ? void open("/api/billing/checkout", { period: p.period }) : router.push("/login?next=/plan"))} className={`btn-3d h-14 w-full text-[18px] ${i ? "is-ghost" : ""}`}>
          {p.label} a {p.period === "yearly" ? "year" : "month"}
        </button>
      ))}
      <p className="text-[15px] leading-[22px] text-ink-2">Renews until you cancel, which you can do here at any time.</p>
      <Problem text={error} />
    </div>
  );
}

export function ManageButton() {
  const { busy, error, open } = useStripePage();
  return (
    <>
      <button type="button" disabled={busy} onClick={() => void open("/api/billing/portal", {})} className="btn-3d is-ghost mt-3 h-14 w-full text-[18px]">
        Change or cancel
      </button>
      <Problem text={error} />
    </>
  );
}
