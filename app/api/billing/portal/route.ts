import { fail, guard, isFailure, ok, SERVER_FAULT } from "@/lib/api/guard";
import { billingEnabled } from "@/lib/billing/plan";
import { stripe } from "@/lib/billing/stripe";
import { siteUrl } from "@/lib/site";

/** Opens Stripe's page for changing the card, seeing invoices and cancelling. */
export async function POST(req: Request): Promise<Response> {
  if (!billingEnabled()) return fail("not_found", "Not found.", 404);
  const g = await guard(false);
  if (isFailure(g)) return g;
  const { data, error } = await g.admin.from("subscriptions").select("customer_id").eq("user_id", g.user.id).maybeSingle();
  if (error) {
    console.error("read subscription failed", error.message);
    return fail("server", SERVER_FAULT, 500);
  }
  if (!data) return fail("not_found", "There’s no plan on this account yet.", 404);
  try {
    const session = await stripe().billingPortal.sessions.create({ customer: data.customer_id, return_url: `${siteUrl(req)}/api/billing/return` });
    return ok({ url: session.url });
  } catch (e) {
    console.error("billing portal failed", e instanceof Error ? e.message : e);
    return fail("server", SERVER_FAULT, 502);
  }
}
