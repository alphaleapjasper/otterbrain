import "server-only";
import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionUser } from "../supabase/server";
import { isPaid } from "./plan";

let client: Stripe | null = null;
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing environment variable STRIPE_SECRET_KEY. See docs/hosting.md.");
  client ??= new Stripe(key);
  return client;
}

export type Period = "monthly" | "yearly";
export const priceId = (period: Period): string | undefined => (period === "yearly" ? process.env.STRIPE_PRICE_YEARLY : process.env.STRIPE_PRICE_MONTHLY) || undefined;

export interface PlanPrice {
  period: Period;
  label: string;
}

/** Prices are set in Stripe, so changing one there changes it here. */
export async function planPrices(): Promise<PlanPrice[]> {
  const wanted = (["monthly", "yearly"] as const).flatMap((period) => {
    const id = priceId(period);
    return id ? [{ period, id }] : [];
  });
  return Promise.all(
    wanted.map(async ({ period, id }) => {
      const price = await stripe().prices.retrieve(id);
      const money = new Intl.NumberFormat("en-SG", { style: "currency", currency: price.currency });
      const digits = money.resolvedOptions().maximumFractionDigits ?? 2;
      return { period, label: money.format((price.unit_amount ?? 0) / 10 ** digits) };
    }),
  );
}

export async function customerFor(admin: SupabaseClient, user: SessionUser): Promise<string> {
  const find = async () => {
    const { data, error } = await admin.from("subscriptions").select("customer_id").eq("user_id", user.id).maybeSingle();
    if (error) throw new Error(error.message);
    return data?.customer_id as string | undefined;
  };
  const known = await find();
  if (known) return known;
  const made = await stripe().customers.create({ email: user.email ?? undefined, metadata: { user_id: user.id } }, { idempotencyKey: `customer-${user.id}` });
  const { error } = await admin.from("subscriptions").upsert({ user_id: user.id, customer_id: made.id }, { onConflict: "user_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  return (await find()) ?? made.id;
}

/**
 * Copies what Stripe says now into our table. Reading the current state, rather than trusting
 * the event, means late, repeated or out-of-order webhooks can't leave the wrong plan behind.
 */
export async function syncCustomer(admin: SupabaseClient, customer: string): Promise<string> {
  const { data: all } = await stripe().subscriptions.list({ customer, status: "all", limit: 100 });
  // Newest first from Stripe; one that is being paid for wins over one that isn't.
  const best = all.find((s) => isPaid(s.status)) ?? all[0];
  const ends = best?.items.data[0]?.current_period_end;
  const status = best?.status ?? "none";
  const { error } = await admin
    .from("subscriptions")
    .update({
      status,
      renews_at: ends ? new Date(ends * 1000).toISOString() : null,
      cancelling: Boolean(best?.cancel_at_period_end || best?.cancel_at),
      updated_at: new Date().toISOString(),
    })
    .eq("customer_id", customer);
  if (error) throw new Error(error.message);
  return status;
}

/** Ends every subscription straight away, so a deleted account is never charged again. */
export async function cancelAll(admin: SupabaseClient, userId: string): Promise<void> {
  const { data, error } = await admin.from("subscriptions").select("customer_id").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.customer_id) return;
  const { data: live } = await stripe().subscriptions.list({ customer: data.customer_id, limit: 100 });
  for (const s of live) await stripe().subscriptions.cancel(s.id);
}
