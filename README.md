# Coffeein

[![CI](https://github.com/akadrkoc/e-commerce-project/actions/workflows/ci.yml/badge.svg)](https://github.com/akadrkoc/e-commerce-project/actions/workflows/ci.yml)

A minimal coffee shop built with Next.js, Prisma and Stripe. Live at [coffee-in.vercel.app](https://coffee-in.vercel.app).

This is a portfolio demo: payments run in Stripe test mode and nothing is shipped.

## Features

- Product listing with search, category filter and sorting, kept in the URL
- Product pages with tasting notes, a quantity picker and related products
- Cart that survives a refresh and reports price or availability changes
- Checkout with prices calculated on the server
- Orders confirmed by signed Stripe webhooks
- Dark theme by default, with a light theme in the header
- Responsive and keyboard accessible, with loading, empty and error states

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, PostgreSQL (Supabase), Prisma 7, Stripe Checkout, Zod, Vitest, Playwright. Hosted on Vercel.

## How checkout works

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Next.js API
    participant D as PostgreSQL
    participant S as Stripe
    B->>A: product ids, quantities, address, idempotency key
    A->>D: read prices, create PENDING order
    A->>S: create payment session
    A-->>B: payment page URL
    B->>S: pay
    S->>A: signed webhook
    A->>D: PENDING → PAID, once
    B->>A: confirmation page reads the order
```

### Design decisions

- **The browser never sends prices.** It sends the total the customer saw, only so the server can say "the price changed" instead of charging a different amount.
- **Money is stored as integer cents**, which avoids floating point rounding.
- **Retries are safe.** Each attempt has an idempotency key with a unique constraint, and webhook events are recorded in the same transaction as the order update.
- **The redirect proves nothing.** The confirmation page shows the order's stored state and asks Stripe directly if the webhook is late.
- **Rate limits live in PostgreSQL**, because serverless instances share no memory and another service would be excessive here.
- **Every page is rendered per request**, because the Content-Security-Policy uses a nonce. A 60-second cache for product listings keeps database load low.

More in [SECURITY.md](SECURITY.md), the [security audit](docs/SECURITY_AUDIT.md) and the [QA report](docs/QA_REPORT.md).

## Local setup

Requires Node.js 24 and PostgreSQL.

```bash
git clone https://github.com/akadrkoc/e-commerce-project.git
cd e-commerce-project
npm install
cp .env.example .env        # then fill in the values
npx prisma migrate deploy
npx prisma generate
npm run seed
npm run dev
```

To receive webhooks locally, run `stripe listen --forward-to localhost:3000/api/webhooks/stripe` and copy the printed secret to `STRIPE_WEBHOOK_SECRET`.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `DATABASE_CA_CERT` | recommended | Database CA certificate; enables identity verification |
| `STRIPE_SECRET_KEY` | yes | Stripe **test** key; live keys are refused |
| `STRIPE_WEBHOOK_SECRET` | yes | Signing secret of the webhook endpoint |
| `APP_URL` | outside Vercel | Public origin for redirects and metadata |

All of them are server-only. The build needs none.

## Tests

```bash
npm run test:unit
npm run test:integration    # needs PostgreSQL
npm run build && npx playwright install chromium && npm run test:e2e
npm run lint && npm run typecheck
```

Integration and browser tests use the databases `coffeein_test` and `coffeein_e2e` on localhost with user and password `postgres`, and create them if needed. Set `TEST_DATABASE_URL` and `E2E_DATABASE_URL` to change that. **They delete all data in these databases**, so they refuse any that is not local or lacks "test" or "e2e" in its name. Stripe is replaced by a local fake.

## Deployment

Migrations do not run automatically. For each release:

1. Set the environment variables in Vercel.
2. Run `npx prisma migrate deploy` against the production database (Supabase session pooler, port 5432).
3. Deploy the code.

In Stripe, add a webhook endpoint for `https://<domain>/api/webhooks/stripe` with these events: `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`.

Give preview deployments their own database, otherwise they write to production.

## Project structure

```
src/
  app/                 Pages and API routes
    api/checkout       Creates orders and payment sessions
    api/cart/quote     Current prices for a stored cart
    api/webhooks/stripe
  components/          UI
  context/             Cart state for React
  lib/                 Domain logic: orders, catalog, validation, rate limits
  proxy.ts             Content-Security-Policy
prisma/                Schema, migrations, seed data
tests/                 Integration and browser tests, fake Stripe server
```

## Known limitations

- No stock levels: products are either available or not.
- No accounts, order history, emails, refunds or admin interface.
- US dollars only, free shipping, no taxes.
- The first visitor after a quiet period may see an outdated listing. Product pages and checkout are always current.
- Errors are logged as JSON but not sent to an alerting service.

## Possible next steps

1. Drop the unused `Product.price` column once this release is stable.
2. Delete personal data from old orders automatically.
3. Add stock levels with atomic reservation.
4. Use readable product URLs, redirecting the current ones.
5. Upgrade to Prisma 8.
