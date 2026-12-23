# Charging for a hosted copy

Billing is off until `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_PRICE_MONTHLY` are **all** set. If one is missing, everyone gets the full limits for nothing, so check `/plan` after deploying.

| | Free | Family |
| --- | --- | --- |
| AI requests a day | `FREE_DAILY_AI_LIMIT` (10) | `DAILY_AI_LIMIT` (60) |
| Marked papers | `FREE_WEEKLY_PAPER_LIMIT` (1 in 7 days) | `DAILY_PAPER_LIMIT` (3 a day) |

Lessons served from the question bank don't use up AI requests.

## Set up Stripe

Do this in a Stripe sandbox first, then again with live keys.

1. Create a product with a monthly recurring price, and a yearly one if you want it. Put the `price_…` IDs in `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_YEARLY`. The amounts on `/plan` are read from Stripe.
2. Turn on the customer portal, and allow customers to cancel and update their card.
3. Add a webhook to `https://<your-address>/api/billing/webhook` for `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
4. Set `NEXT_PUBLIC_SITE_URL`, then rebuild. The home and privacy pages read these settings when they are built.

To test locally: `stripe listen --forward-to localhost:3210/api/billing/webhook`, then pay with card `4242 4242 4242 4242`.

## How it behaves

- Card details go only to Stripe. The app keeps the plan's status and renewal date.
- A failed payment keeps the plan while Stripe retries, then drops to Free. Nothing is deleted.
- Deleting an account cancels its plan straight away. It doesn't refund; do that in Stripe.
- Children see a plain limit message. Plans appear only in Settings and on the home page.
