import { z } from "zod";
import { fail, guard, isFailure, ok, SERVER_FAULT } from "@/lib/api/guard";
import { billingEnabled, isPaid } from "@/lib/billing/plan";
import { customerFor, priceId, stripe, syncCustomer } from "@/lib/billing/stripe";
import { siteUrl } from "@/lib/site";

const bodySchema = z.object({ period: z.enum(["monthly", "yearly"]) });

/** Opens Stripe's payment page. Card details never reach this app. */
export async function POST(req: Request): Promise<Response> {
  if (!billingEnabled()) return fail("not_found", "Not found.", 404);
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  const price = parsed.success ? priceId(parsed.data.period) : undefined;
  if (!price) return fail("bad_request", "Choose monthly or yearly.", 400);
  const g = await guard(false);
  if (isFailure(g)) return g;
  try {
    const customer = await customerFor(g.admin, g.user);
    if (isPaid(await syncCustomer(g.admin, customer))) return fail("bad_request", "This account already has the Family plan. Refresh the page to manage it.", 409);
    const base = siteUrl(req);
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      customer,
      line_items: [{ price, quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${base}/api/billing/return`,
      cancel_url: `${base}/plan`,
    });
    if (!session.url) throw new Error("Stripe returned no payment page");
    return ok({ url: session.url });
  } catch (e) {
    console.error("checkout failed", e instanceof Error ? e.message : e);
    return fail("server", SERVER_FAULT, 502);
  }
}
