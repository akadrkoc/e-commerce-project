# Security

Coffeein is a portfolio demo. Payments run in Stripe test mode and nothing is shipped.

## Reporting a vulnerability

Use **Security > Report a vulnerability** on the GitHub repository. If that button is missing, private reporting is not enabled yet: open an issue that asks for a private contact, without describing the vulnerability.

Please test against a local copy, not the public deployment.

## Security model

There are no accounts, sessions or admin features. The only cookie stores the chosen color theme. The only untrusted party is the browser (and anything else that calls the API).

| Boundary | Rule |
|---|---|
| Browser → API | Strict Zod schemas reject unknown fields; body size, rate and content type are limited |
| Prices | The browser sends product ids and quantities. Amounts always come from the database |
| Payment | An order becomes `PAID` only from a signature-verified webhook or a direct Stripe API lookup, and only if session, amount and currency match |
| Redirect URLs | Built from server configuration, never from request headers |
| App → database | Parameterized queries, CHECK constraints, row level security against Supabase's public API |
| Page content | Nonce-based Content-Security-Policy without `unsafe-inline` scripts |

## Personal data

- Checkout stores email, name and address in the `Order` table. Only the email goes to Stripe, to prefill the payment page. Card data never reaches this application.
- Whoever has a confirmation link sees items, total and order reference, but no personal data.
- IP addresses are stored only as SHA-256 hashes for rate limiting. Entries older than a day are removed during later requests, not on a schedule. Hashing an IP address is pseudonymization, not anonymization.
- Orders are not deleted automatically.

## If a secret leaks

1. **Database:** reset the password in Supabase, update `DATABASE_URL` in Vercel, redeploy.
2. **Stripe key:** roll it in Stripe > Developers > API keys, update `STRIPE_SECRET_KEY`, redeploy.
3. **Webhook secret:** roll it on the webhook endpoint, update `STRIPE_WEBHOOK_SECRET`, redeploy.

Rotate first; removing the value from Git history does not make it secret again.
