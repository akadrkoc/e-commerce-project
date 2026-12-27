# Security audit

Date: 2026-12-26, updated 2026-12-27. Audited commit: `9dac3c2`. Guide: OWASP ASVS. The fixes were merged in pull request #14 (`3368e09`) and are live.

Exploits were run only against a local copy. The public deployment received a few ordinary page requests to read headers and status codes.

## Findings

| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | Critical | Customers could choose their own price | Fixed and verified |
| 2 | High | "Order confirmed" without payment; payments never verified or recorded | Fixed and verified |
| 3 | High | Vulnerable dependencies, including a critical range for Next.js | Fixed and verified, except the Prisma CLI (#13) |
| 4 | Medium | Payment redirect URLs taken from the `Origin` header | Fixed and verified |
| 5 | Medium | Database certificate not verified | Fixed; whether `DATABASE_CA_CERT` is set in production requires manual verification |
| 6 | Medium | No rate or body size limits | Fixed and verified |
| 7 | Medium | Duplicate submissions created separate payments | Fixed and verified |
| 8 | Medium | No CSP, clickjacking or MIME sniffing protection | Fixed and verified |
| 9 | Medium | `/products` showed outdated prices until the next deployment | Fixed and verified |
| 10 | Low | Prices stored as floating point | Fixed and verified |
| 11 | Low | Shipping address copied into Stripe metadata | Fixed and verified |
| 12 | Potential | Tables without row level security in Supabase's `public` schema | Fixed, migration applied in production; whether the REST API was exposed requires manual verification |
| 13 | Low | Four high-rated advisories in the Prisma CLI | Unresolved, not reachable |

### 1. Customers could choose their own price

- **Where:** `src/app/api/checkout/route.ts`, `unit_amount: Math.round(item.price * 100)`
- **Evidence:** the original route accepted 99 units of a product that does not exist at $0.01 and passed `"unit_amount":1` to Stripe (HTTP 200).
- **Cause:** the API trusted name and price from the browser and never read the database. The old validation test checked a copy of the schema, so it could not notice.
- **Fix:** strict schema with ids and quantities only; `quoteCart` prices the cart from the database. The total the customer saw is sent only for comparison, and a difference returns 409 with the new prices.
- **Verification:** `tests/integration/checkout.test.ts`, "pricing".

### 2. Orders confirmed without payment

- **Where:** `src/app/checkout/success/page.tsx`
- **Evidence:** the page was static, always showed "Order confirmed!" and emptied the cart. There was no webhook and no order record.
- **Fix:** `Order` and `OrderItem` tables, a signature-verified webhook, and a lookup at Stripe when the webhook is late. Session, amount and currency must match, and only `PENDING` orders can change state.
- **Verification:** "payment webhook" and "confirmation page data" integration tests; "does not confirm or clear the cart without payment" browser test.

### 3. Vulnerable dependencies

- **Evidence:** `npm audit` reported 42 vulnerabilities (3 critical, 24 high). Next.js 16.2.1 was in a critical range.
- **Fix:** Next.js 16.5.3 and compatible updates of the rest, without `--force`.
- **Verification:** 4 remain, see #13.

### 4. Redirect URLs from the Origin header

- **Evidence:** a request with `Origin: https://evil.example` produced `success_url: https://evil.example/checkout/success`. Browsers set this header themselves, so an attacker could mainly create misleading payment links on this shop's Stripe account.
- **Fix:** `getAppUrl` in `src/lib/env.ts` uses configuration only.

### 5. Database certificate not verified

- **Where:** `src/lib/prisma.ts`, `rejectUnauthorized: false`
- **Evidence:** the original build connected to a database presenting a self-signed certificate for `untrusted.invalid`.
- **Fix:** with `DATABASE_CA_CERT` set, a wrong CA and a wrong host name are both refused (checked manually). Without it the old behaviour remains, so that production keeps working, and a warning is logged.

### 6–8. Limits, duplicates, headers

- Rate limits (10 checkouts and 60 quotes per minute and address) are counted atomically in Postgres, because serverless instances share no memory. Bodies are limited to 32 KB, webhooks to 256 KB.
- The browser sends an idempotency key per attempt, backed by a unique constraint and a Stripe idempotency key. Eight simultaneous submissions produce one order and one session.
- `src/proxy.ts` sets a nonce-based CSP. The only exception is `style-src-attr 'unsafe-inline'`, which `next/image` needs.

### 9. Outdated prices

- **Evidence:** after changing a price in the database, the original `/products` still showed the old one, because the page was generated at build time.
- **Fix:** listings are cached for 60 seconds; product pages and checkout read the database directly.

### 12. Row level security

Supabase serves the `public` schema through a REST API protected by row level security, which no table had. Whether that API is enabled for this project could not be checked. The migration enables RLS without policies; the application connects as table owner and is unaffected. `_prisma_migrations` is not covered.

### 13. Prisma CLI

`mysql2` and `effect` come with the `prisma` command line tool. The shop uses PostgreSQL and does not load them at runtime. The offered fix is the major upgrade to Prisma 8.

## Checked without findings

- **Secrets:** gitleaks 8.30.1 found nothing in the full Git history. The browser bundle contains no secret names or values.
- **SQL injection:** all queries are parameterized; the only raw query uses bound parameters.
- **XSS:** React escapes output. The one use of `dangerouslySetInnerHTML` (structured data) escapes `<`.
- **CSRF:** no cookie carries any authority (the only one stores the color theme), and the JSON content type requirement forces a CORS preflight that is not granted.
- **SSRF:** the image optimizer accepts only `images.unsplash.com/photo-*`.

## Not applicable

- **Authentication, sessions, roles, account recovery:** the project has no accounts, and adding them was out of scope.
- **Inventory:** the data has no stock levels and none were invented. Products have an `active` flag instead. Concurrency tests cover orders, webhooks and rate limits.

## Remaining risks

- Automated tests use a local fake of the Stripe API. A successful test mode payment and its webhook were checked once in production (see `QA_REPORT.md`); expired, failed and delayed payments were not.
- A payment that does not match its order is logged as `payment.mismatch` and left `PENDING`. Somebody has to look at the logs.
- The rate limit relies on `x-forwarded-for`, which is trustworthy on Vercel but can be spoofed on hosts that do not overwrite it.
- There is no data retention job for orders.
