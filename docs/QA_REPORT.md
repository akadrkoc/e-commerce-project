# QA report

Date: 2026-12-26. Everything below ran locally on macOS with Node 24 and PostgreSQL 17. The CI workflow passes `actionlint` but has not run on GitHub yet.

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

Automated checks (axe, WCAG 2.2 A/AA and best practices) report no problems on seven pages at two screen sizes. This does not prove WCAG conformance.

Fixed: low contrast text, unlabelled quantity buttons, skipped heading levels, faint form borders, missing focus outlines, focus lost after removing an item, no announcements for cart changes, no skip link, no autocomplete hints, no reduced motion support.

**Requires manual verification:** a full pass with VoiceOver or NVDA, and 200%/400% zoom.

## Performance

Lighthouse 13, mobile preset, one local run per page. Differences of a few tenths of a second are noise.

| Page | Score before → after | LCP before → after | JavaScript before → after |
|---|---|---|---|
| Home | 100 → 99 | 1.9 → 2.0 s | 161 → 150 KB |
| Products | 98 → 99 | 2.3 → 2.0 s | 161 → 150 KB |
| Product | 100 → 100 | 1.8 → 0.9 s | 167 → 150 KB |
| Cart | 100 → 100 | 0.8 → 0.8 s | 161 → 152 KB |

Layout shift is 0 throughout. INP needs real visitors and was not measured. The Lighthouse accessibility score rose from 93–95 to 100. The cart's SEO score fell to 63 because it is deliberately excluded from search engines.

The original was already fast, so no further optimization was made. All pages are now rendered per request, which the CSP nonce requires; the effect on Vercel's response times has not been measured.
