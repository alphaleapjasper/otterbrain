import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "../env";
import { dailyPaperLimit } from "../papers/limits";

/**
 * Billing is off unless all three Stripe settings are present. With it off, as on a
 * self-hosted copy, everyone gets the full limits and nothing about plans is shown.
 */
export function billingEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_PRICE_MONTHLY);
}

/** Stripe keeps retrying a failed card while "past_due", so practice isn't cut off for it. */
const PAID = new Set(["active", "trialing", "past_due"]);
export const isPaid = (status: string | null | undefined): boolean => PAID.has(status ?? "");

export interface Limits {
  free: boolean;
  /** AI requests a day. */
  ai: number;
  papers: number;
  /** Days the paper limit covers. */
  paperDays: number;
}

function setting(name: string, fallback: number): number {
  const n = Number(process.env[name] || Number.NaN);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

export const freeLimits = (): Limits => ({ free: true, ai: setting("FREE_DAILY_AI_LIMIT", 10), papers: setting("FREE_WEEKLY_PAPER_LIMIT", 1), paperDays: 7 });
export const fullLimits = (): Limits => ({ free: false, ai: serverEnv.dailyAiLimit(), papers: dailyPaperLimit(), paperDays: 1 });

export async function limitsFor(admin: SupabaseClient, userId: string): Promise<Limits> {
  if (!billingEnabled()) return fullLimits();
  const { data, error } = await admin.from("subscriptions").select("status").eq("user_id", userId).maybeSingle();
  if (error) {
    // A fault on our side shouldn't take away what a family paid for. The full limits still cap use.
    console.error("read subscription failed", error.message);
    return fullLimits();
  }
  return isPaid(data?.status) ? fullLimits() : freeLimits();
}
