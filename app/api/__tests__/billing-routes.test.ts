import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase, type FakeDb } from "./fake-supabase";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "parent@example.com" };
const SECRET = "whsec_test";
type Sub = { id: string; status: string; cancel_at_period_end: boolean; items: { data: { current_period_end: number }[] } };

let db: FakeDb;
let subs: Sub[];
let deleted: string[];
const cancel = vi.fn();
const checkout = vi.fn();
const sub = (id: string, status: string): Sub => ({ id, status, cancel_at_period_end: false, items: { data: [{ current_period_end: 1_800_000_000 }] } });

vi.mock("stripe", async (original) => {
  const { default: Real } = await original<typeof import("stripe")>();
  const real = new Real("sk_test_x");
  return {
    default: class {
      webhooks = real.webhooks;
      customers = { create: async () => ({ id: "cus_1" }) };
      subscriptions = { list: async () => ({ data: subs }), cancel };
      checkout = { sessions: { create: checkout } };
      billingPortal = { sessions: { create: async () => ({ url: "https://stripe.test/portal" }) } };
    },
  };
});
vi.mock("@/lib/env", () => ({ isConfigured: () => true, serverEnv: { dailyAiLimit: () => 60 } }));
vi.mock("@/lib/supabase/server", () => ({
  getUser: async () => USER,
  createAdminClient: () => ({
    ...fakeSupabase(db),
    storage: { from: () => ({ list: async () => ({ data: [], error: null }) }) },
    auth: { admin: { deleteUser: async (id: string) => (deleted.push(id), { error: null }) } },
  }),
  createUserClient: async () => ({ auth: { signOut: async () => ({}) } }),
}));

const post = (body: unknown) => new Request("http://test/api", { method: "POST", body: JSON.stringify(body) });
const row = () => db.tables.subscriptions[0];

async function webhook(type: string, sign = SECRET): Promise<Response> {
  const { default: Stripe } = await vi.importActual<typeof import("stripe")>("stripe");
  const payload = JSON.stringify({ id: "evt_1", object: "event", type, data: { object: { customer: "cus_1" } } });
  const signature = new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload, secret: sign });
  const { POST } = await import("../billing/webhook/route");
  return POST(new Request("http://test/api", { method: "POST", body: payload, headers: { "stripe-signature": signature } }));
}

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("STRIPE_PRICE_MONTHLY", "price_m");
  vi.stubEnv("STRIPE_PRICE_YEARLY", "");
  vi.stubEnv("FREE_DAILY_AI_LIMIT", "");
  vi.stubEnv("FREE_WEEKLY_PAPER_LIMIT", "");
  subs = [];
  deleted = [];
  cancel.mockReset();
  checkout.mockReset().mockResolvedValue({ url: "https://stripe.test/pay" });
  db = { tables: { subscriptions: [{ user_id: USER.id, customer_id: "cus_1", status: "none" }] }, rpc: {} };
});

describe("limits", () => {
  const limits = async () => (await import("@/lib/billing/plan")).limitsFor(fakeSupabase(db) as never, USER.id);

  it("gives a self-hosted copy everything", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect(await limits()).toEqual({ free: false, ai: 60, papers: 3, paperDays: 1 });
  });

  it.each([["none", 10], ["canceled", 10], ["unpaid", 10], ["active", 60], ["trialing", 60], ["past_due", 60]])("%s gets %i AI requests", async (status, ai) => {
    row().status = status;
    expect((await limits()).ai).toBe(ai);
  });

  it("passes the weekly paper limit to the database", async () => {
    const args = vi.fn(() => null);
    db.rpc.start_paper_attempt = args;
    const { POST } = await import("../papers/attempts/route");
    expect((await POST(post({ paperId: "sample-p6-maths-sa2-mangrove" }))).status).toBe(429);
    expect(args).toHaveBeenCalledWith(expect.objectContaining({ p_limit: 1, p_days: 7 }));
  });
});

describe("webhook", () => {
  it("turns the plan on and off with Stripe", async () => {
    subs = [sub("a", "active")];
    expect((await webhook("customer.subscription.created")).status).toBe(200);
    expect(row()).toMatchObject({ status: "active", renews_at: new Date(1_800_000_000_000).toISOString() });
    subs = [sub("a", "canceled")];
    await webhook("customer.subscription.deleted");
    expect(row().status).toBe("canceled");
  });

  it("keeps the live plan when a late event is about an old one", async () => {
    subs = [sub("newest", "incomplete_expired"), sub("live", "active"), sub("old", "canceled")];
    await webhook("customer.subscription.deleted");
    expect(row().status).toBe("active");
  });

  it("refuses events Stripe didn't sign", async () => {
    subs = [sub("a", "active")];
    expect((await webhook("customer.subscription.created", "whsec_other")).status).toBe(400);
    expect(row().status).toBe("none");
  });
});

describe("checkout", () => {
  it("opens a payment page for this account", async () => {
    db.tables.subscriptions = [];
    const { POST } = await import("../billing/checkout/route");
    const body = await (await POST(post({ period: "monthly" }))).json();
    expect(body.data.url).toBe("https://stripe.test/pay");
    expect(checkout).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_1", line_items: [{ price: "price_m", quantity: 1 }] }));
    expect(row()).toMatchObject({ user_id: USER.id, customer_id: "cus_1" });
  });

  it("never sells a second plan, even before the webhook arrives", async () => {
    subs = [sub("a", "active")];
    const { POST } = await import("../billing/checkout/route");
    expect((await POST(post({ period: "monthly" }))).status).toBe(409);
    expect(checkout).not.toHaveBeenCalled();
  });

  it("refuses a period that isn't sold, and is hidden without Stripe", async () => {
    const { POST } = await import("../billing/checkout/route");
    expect((await POST(post({ period: "yearly" }))).status).toBe(400);
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect((await POST(post({ period: "monthly" }))).status).toBe(404);
  });
});

describe("deleting an account", () => {
  const remove = async () => (await import("../account/delete/route")).POST(post({ email: USER.email }));

  it("cancels the plan first", async () => {
    subs = [sub("a", "active")];
    expect((await remove()).status).toBe(200);
    expect(cancel).toHaveBeenCalledWith("a");
    expect(deleted).toEqual([USER.id]);
  });

  it("keeps the account if the plan can't be cancelled", async () => {
    subs = [sub("a", "active")];
    cancel.mockRejectedValue(new Error("Stripe is down"));
    expect((await remove()).status).toBe(502);
    expect(deleted).toEqual([]);
  });
});
