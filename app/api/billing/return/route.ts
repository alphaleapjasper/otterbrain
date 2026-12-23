import { NextResponse } from "next/server";
import { guard, isFailure } from "@/lib/api/guard";
import { billingEnabled } from "@/lib/billing/plan";
import { syncCustomer } from "@/lib/billing/stripe";
import { siteUrl } from "@/lib/site";

/** Back from Stripe: read the plan now, so the page is right even if the webhook is still on its way. */
export async function GET(req: Request): Promise<Response> {
  const g = await guard(false);
  if (!isFailure(g) && billingEnabled()) {
    try {
      const { data } = await g.admin.from("subscriptions").select("customer_id").eq("user_id", g.user.id).maybeSingle();
      if (data) await syncCustomer(g.admin, data.customer_id);
    } catch (e) {
      // The webhook will still bring the change in.
      console.error("sync after checkout failed", e instanceof Error ? e.message : e);
    }
  }
  return NextResponse.redirect(`${siteUrl(req)}/plan`, 303);
}
