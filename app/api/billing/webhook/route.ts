import type Stripe from "stripe";
import { fail, ok, SERVER_FAULT } from "@/lib/api/guard";
import { billingEnabled } from "@/lib/billing/plan";
import { stripe, syncCustomer } from "@/lib/billing/stripe";
import { createAdminClient } from "@/lib/supabase/server";

/** Stripe calls this when a subscription changes. Anything not signed by Stripe is refused. */
export async function POST(req: Request): Promise<Response> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!billingEnabled() || !secret) return fail("not_found", "Not found.", 404);
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return fail("bad_request", "Bad signature.", 400);
  }
  if (!event.type.startsWith("customer.subscription.")) return ok({ ignored: true });
  const { customer } = event.data.object as Stripe.Subscription;
  try {
    await syncCustomer(createAdminClient(), typeof customer === "string" ? customer : customer.id);
  } catch (e) {
    // Anything but a 2xx makes Stripe send it again later.
    console.error("subscription sync failed", e instanceof Error ? e.message : e);
    return fail("server", SERVER_FAULT, 500);
  }
  return ok({ synced: true });
}
