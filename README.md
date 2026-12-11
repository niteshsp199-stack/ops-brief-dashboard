# Operations Dashboard

A small Next.js dashboard for a quick daily read on service errors, degradation, and cost. The dashboard reads `service-usage.json` through a protected server-side API route and does not need a database or external API keys.

## Run locally

Requirements: Node.js 20.9 or newer.

```bash
npm install && npm run dev
```

Open [http://localhost:3000](http://localhost:3000). In development, the email and password are prefilled with `*******`; click **Sign in to dashboard** to use the demo account. This masked shortcut works only outside production. The underlying public demo credentials are `admin@example.com` and `ops-demo-2026`. `npm run build` creates the production build and `npm start` serves it locally.

For production, configure `DASHBOARD_ADMIN_EMAIL`, `DASHBOARD_ADMIN_PASSWORD`, and a unique random `AUTH_SECRET` of at least 32 characters in the hosting provider's environment settings. Production refuses sign-in and data access if these are missing. `.env.example` shows the names; never copy real values into tracked files.

## Sign-in and operations review

Admin sign-in uses an HTTP-only, same-site, signed session cookie with an eight-hour lifetime. The usage API checks the session before returning data; the dashboard has a logout action. The default view shows the latest-day offender and error count, plus spend and trend context for the selected period. Use the 1, 2, or 3 week range controls to compare errors and cost with the previous equal-length period. The briefing is organized around reliability fixes, pipeline hygiene, FinOps decisions, and team alerting practices.

## Data cleanup

The fixture includes repeated date/service rows, mixed service-name casing, null `p95_ms` values, and a negative `cost_usd` value. `lib/cleanData.ts` normalizes service names to lowercase, keeps the first record for each date + normalized service pair, defaults invalid or null numeric values to zero, and clamps negative counts, latency, and costs to zero. The API route applies this cleanup on every request before returning the records.

## Dashboard behavior

- “Today” means the latest date available in the fixture (October 30, 2026).
- The 30-day cost covers the latest available date and the 29 preceding calendar days.
- Selecting a service or region filters the chart, period totals, comparisons, and briefing insights. The daily offender, error, and successful-request KPIs continue to use the latest day.
- The service-outcome chart compares successful requests and errors for every service on separate, clearly labeled axes. It follows the selected region and time range, while retaining the all-service breakdown.
- The analytics section adds daily request mix and weekday/weekend cadence, a selectable p95/error-rate deep dive, spend versus cost per 10,000 requests, regional spend and reliability, and a service-level reliability/unit-cost table. These views follow the selected time, service, and region filters.
- The data hygiene explorer compares the authenticated raw source (`/api/usage?view=raw`) with cleaned API output. It highlights exact duplicates, case-normalized key collisions, null p95 values, and negative costs. Raw data is visible only to a signed-in admin and is kept out of dashboard metrics.
- The briefing compares regional spend over the selected period against the previous equal-length period and shows each region's share of selected spend.
- On wide screens, the briefing panel stays sticky while the chart area scrolls.
- Smart alerts look for an error-rate or p95-latency rise greater than 200% from the previous available day, plus a 10-day comparison to catch sustained degradation that does not spike on one day. A rise above 200% means the new value is more than three times the comparison value. A zero-to-positive day-over-day transition is treated as a spike. The fixture's search latency climbs steadily, so the 10-day comparison is needed to flag its October 20–30 degradation.
- When daily rows include multiple regions, requests, errors, and cost are summed; p95 latency uses the highest regional p95.

## Tests

```bash
npm test
```

The tests cover data cleanup and signed admin-session helpers.

## Deployment

This app uses the Next.js App Router and can deploy to Vercel with the repository root and default Next.js build settings. It is also configured for Cloudflare Workers with the OpenNext adapter (`open-next.config.ts`, `wrangler.jsonc`). The usage fixture is statically bundled into the API worker so the route does not depend on a local filesystem at runtime. Cloudflare currently recommends vinext for new projects; OpenNext remains the documented adapter path for this existing Next.js application.

For Cloudflare, install the configured dependencies with `npm install` and authenticate with `npx wrangler login`, or use a `CLOUDFLARE_API_TOKEN` with permission to deploy Workers Scripts. The account ID is already configured in `wrangler.jsonc`. Preview with `npm run cf:preview` and deploy with `npm run cf:deploy`. The adapter targets Cloudflare Workers rather than static-only Pages because the dashboard uses authenticated API routes. This deployment uses the account's `workers.dev` subdomain; Cloudflare requires registering one in Workers & Pages before the first deploy.

Production is deployed at <https://ops-brief-niteshsp199-stack.niteshsp199-ops-brief.workers.dev>.

The production admin credentials and `AUTH_SECRET` are stored as Worker secrets, not in this repository. The deploy script preserves variables and secrets already set in Cloudflare. The initial admin password is provided to the project owner separately; rotate it with `npx wrangler secret put DASHBOARD_ADMIN_PASSWORD` when needed.
