# QA report

Date: 2026-12-26, production checks added 2026-12-27. Unless stated otherwise, everything below ran locally on macOS with Node 24 and PostgreSQL 17. The CI workflow (`check`, `e2e`, `security`) has since passed on GitHub, for pull request #14 and for `main` after the merge.

## Results

| Check | Before | After |
|---|---|---|
| Unit tests | 14 passed | 43 passed |
| Integration tests (real PostgreSQL) | none | 38 passed |
| Browser tests (production build, desktop and mobile Chromium) | none | 36 passed |
| Lint, type check | pass | pass |
| Production build | fails without a Stripe key and database | passes without any secrets |
| `npm audit` | 42 (3 critical) | 4 (0 critical) |

No tests are skipped. To check that the tests detect mistakes, six safeguards were removed one at a time (availability check, payment match, state transitions, price comparison, duplicate handling, payment status). The suite failed each time.

The existing cart tests were kept; they now use integer cents. The existing validation tests now import the real schema instead of a copy.

### After the redesign (2026-12-27)

The dark and light themes, search and filters were added in pull requests #21 and #22. The suite then had 49 unit, 38 integration and 52 browser tests, all passing.

Clicking through the live site found one bug the tests had missed: choosing a category and changing the sort order right after it lost the category. It is fixed and has a regression test.

## Production checks

Run against https://coffee-in.vercel.app with commit `3368e09`, using ordinary page requests and Stripe test mode. No load or security tests were run there.

| Check | Result | Source |
|---|---|---|
| Main pages and all six product pages return 200, an unknown product returns 404 | pass | HTTP requests |
| `robots.txt`, `sitemap.xml`, CSP and other security headers are present | pass | HTTP requests |
| Database migrations | up to date | `prisma migrate status`, run by the owner |
| Test payment for one item ($21.99) | order `PAID` with the expected item, total and currency | Read-only database query, run by the owner |
| `checkout.session.completed` webhook | delivered with 200 and recorded | Stripe dashboard and the same query, checked by the owner |
| Second test payment after replacing the Stripe key and database password | pass | Reported by the owner |

After the redesign, the pages, both themes, all filters and adding to the cart were checked again in a browser on the live site. No order was placed in that round.

Not tested in production: expired, failed and delayed payments. Integration tests cover them against the local Stripe fake.

## Functional problems found and fixed

| Problem | Fix |
|---|---|
| The cart was lost on refresh, and after cancelling a payment | Stored in the browser and synchronized between tabs |
| Checkout errors from the server were ignored silently | Shown in the form, with the affected field marked |
| The pay button became active again during the redirect | Stays disabled until the page changes |
| Unknown products returned HTTP 200 | Real 404 page |
| Quantities above 99 failed only at checkout | Limited in the cart |
| No error page, and broken images stayed empty | Error page and image placeholder |

## Accessibility

Automated checks (axe, WCAG 2.2 A/AA and best practices) report no problems on eight pages, in both themes and at two screen sizes. This does not prove WCAG conformance.

Fixed: low contrast text, unlabelled quantity buttons, skipped heading levels, faint form borders, missing focus outlines, focus lost after removing an item, no announcements for cart changes, no skip link, no autocomplete hints, no reduced motion support.

**Requires manual verification:** a full pass with VoiceOver or NVDA, and 200%/400% zoom.

## Performance

Lighthouse 13, mobile preset, against a local production build. Differences of a few tenths of a second are noise.

### Current design

Median of three runs per page, measured at `22f6e5a`.

| Page | Score, dark | LCP, dark | Score, light | LCP, light | JavaScript |
|---|---|---|---|---|---|
| Home | 99 | 2.0 s | 100 | 1.7 s | 151 KB |
| Products | 99 | 2.2 s | 98 | 2.4 s | 153 KB |
| Product | 100 | 1.6 s | 99 | 2.2 s | 151 KB |
| Cart | 100 | 0.8 s | 96 | 2.9 s | 152 KB |

Accessibility and best practices score 100 on every page. The light theme loads 100 KB of fonts instead of 39 KB: only the fonts of the default dark theme are preloaded, and light pages fetch their own in addition. This is most visible on the cart page.

### Original audit

One run per page, before the redesign.

| Page | Score before → after | LCP before → after | JavaScript before → after |
|---|---|---|---|
| Home | 100 → 99 | 1.9 → 2.0 s | 161 → 150 KB |
| Products | 98 → 99 | 2.3 → 2.0 s | 161 → 150 KB |
| Product | 100 → 100 | 1.8 → 0.9 s | 167 → 150 KB |
| Cart | 100 → 100 | 0.8 → 0.8 s | 161 → 152 KB |

Layout shift is 0 throughout. INP needs real visitors and was not measured. The Lighthouse accessibility score rose from 93–95 to 100. The cart's SEO score fell to 63 because it is deliberately excluded from search engines.

The original was already fast, so no further optimization was made. All pages are now rendered per request, which the CSP nonce requires; the effect on Vercel's response times has not been measured.
