# TODO

## Deploy cache fix (2026-12-17)
- [x] A missing file under `/_app/immutable/` was cached for a year as a 404. A browser that asked for a new file during a deploy kept that 404 and the page never loaded its scripts. The worker that `scripts/wrap-worker.mjs` writes now sends `no-store` on those 404s; real files keep the one-year cache. Remove that part after moving to SvelteKit 3 and adapter-cloudflare 8, which fix this upstream

Affiliate program + developer tooling for Bee Shopify apps.
Stack: SvelteKit 5 (runes) · shadcn-svelte · Tailwind v4 · Cloudflare Workers · D1 + Drizzle · KV.

Three roles, one login (email magic-code):
- `affiliate` — partner promoting Bee apps, sees own referrals/commissions/payouts
- `staff` — read-only, scoped to granted apps, affiliate visibility optional
- `admin` — full access, the only role that can write

## Cleanup

- [x] Delete InternKitty routes, services, queries, posts and components
- [x] Delete InternKitty server lib (auth, oauth, r2, rbac, notifications, ...)
- [x] Delete Bee SEO docs, drizzle migrations and stale static assets
- [x] Rewrite CLAUDE.md / AGENTS.md / README.md for the affiliate app
- [x] Retarget package.json, wrangler.jsonc, vite.config.ts, drizzle.config.ts
- [x] Strip InternKitty role themes out of app.css
- [x] Run `npm install` and `npm run check` (0 errors)

## Foundation

- [x] Drizzle schema: users, sessions, loginCodes, apps, affiliates, affiliateApps,
      referralClicks, referrals, referralClaims, commissions, payouts,
      partnerSyncRuns, auditLog
- [x] D1 client + `initDb` singleton per request
- [x] Magic-code auth (request code → verify → session cookie)
- [x] `hooks.server.ts` session load + role guards for `/app` and `/admin`
- [x] Email sender (tools.capaxe.com/email) with login-code + lifecycle templates
- [x] Generate migration `0000` and apply it to local D1
- [x] Create the D1 database and paste `database_id` into wrangler.jsonc
      (`npx wrangler d1 create bee-affiliates`) — the only placeholder left
- [x] Set the secrets: `CRON_SECRET`, `EMAIL_API_KEY`

## Affiliate portal (`/app`)

- [x] Sidebar shell: Home, Referrals, Payouts, Reports, Settings
- [x] Home — commission/payout stat cards + affiliated apps table with copy link
- [x] Pending-approval banner while affiliate status is `pending`
- [x] Referrals — searchable table + "Claim referral" dialog
- [x] Payouts — payout history with line items
- [x] Reports — commissions, revenue, referrals, payouts, funnel over a date range
- [x] Settings — profile, payout details, tax info
- [x] `/r/[code]` click tracker → App Store listing with ref cookie

## Admin (`/admin`)

- [x] Overview — program-wide stats and queues needing action
- [x] Apps — CRUD Shopify apps, commission rate, listing URL, icon
- [x] Affiliates — approve / reject / suspend, per-affiliate override rates
- [x] Claims — review queue, approve → creates referral, reject with reason
- [x] Referrals — all referrals, source (auto vs claim), manual attribution
- [x] Commissions — generated lines, adjust / void
- [x] Payouts — build a payout batch from approved commissions, mark paid
- [x] Partner sync — run history, trigger a manual sync

## Attribution

- [x] Click tracking with ref cookie (90-day window) + landing capture
- [x] Signed install ingest (`POST /api/track/install`) — the only automatic path
- [x] Manual claim flow with admin review
- [x] Shopify Partner API client (transactions + app installs, GraphQL)
- [x] Matcher: shop domain → click / claim → referral → commission lines
- [x] `POST /api/cron/sync` entry point for a scheduler (bearer-guarded)
- [x] Connect the Partner account (credentials live in the database now, encrypted,
      not as worker secrets)

## Merchants & revenue

- [x] `merchants`, `installs`, `install_events` — every shop, referred or not
- [x] `transactions` — all Partner revenue, the source of truth for dashboards
- [x] Sync records revenue + merchants for every transaction, commissions only
      for attributed shops
- [x] Admin → Merchants: list, filter by app/status, contact details, per-app
      revenue, uninstall reasons and feedback
- [x] Admin overview: gross / net / this month / MoM, revenue-by-app table
- [x] Apps page: installs, churn, this month and gross per app

- [x] Count installs on stores that pay Shopify (2026-11-19). `shop-plan.ts` sorts
      `merchants.shopify_plan` into paid, dev, trial, inactive or unknown. Merchants
      defaults to paying stores; the dashboard, apps list and app page show paying
      out of live. On the day: 66 paying of 138 live, 31 dev, 41 unknown.
- [x] An unrecognised plan ("free", "pro", "Regular") no longer replaces a known
      one in `upsertMerchant` (2026-11-26). Bee Subscriptions had turned Vintage
      Sangini's "basic" into "free" that morning. Live once pushed.
- [x] Fixed 6 merchant plans in production from the apps' own databases
      (2026-11-26): Vintage Sangini to basic, flora and four other dev stores to
      their dev plan. Now 65 paying installs on 44 stores, 28 stores unknown.
- [x] Checked storefronts of the 45 live stores with no confirmed plan (2026-11-26).
      9 stores on "free", "Regular" or blank opened without a password and were
      set to "Basic" (a guess: the real plan is unknown). 5 stores counted as
      paying asked for a password or were unavailable and were left as paying
      on request: lekan-xqvfhkjc, si0hf1-82, zephryinewynterltd, bici-test,
      gm0nkw-tn. Now 74 paying installs on 53 stores, 19 stores unknown.
- [x] Overview audit (2026-11-26). Revenue, net, Shopify share, MRR, ARR,
      affiliates and commissions matched the raw rows. Fixed the rest:
  - [x] Two of the same lifecycle event in a row now count once
        (`repeatsNeighbour` in merchant.ts), on the app's report and the
        Partner sync alike. Deleted 189 duplicate events (152 late app
        installs, 37 Partner uninstalls) and recounted 153 installs. New
        installs, last 30 days: 75 became 40.
  - [x] Daily storefront check (`services/storefront.ts`, run by the cron)
        closes installs on stores answering HTTP 423 "This store is
        unavailable" and reopens them when they return. Closed the first 14
        by hand on 2026-11-26, so today's chart shows 14 closures at once.
  - [x] "$0 last month" replaces "No prior month to compare"; the paying card
        also shows paying stores.
  - [x] Removed the 17 team test stores (owner email at capaxe.com or the
        owner's Gmail) and added them to `internal_shops` (2026-11-26). New
        capaxe.com stores are excluded automatically; a store on a personal
        address still has to be added by hand. Now 88 live installs on 69
        stores, 52 paying installs on 46 stores, 208 merchants.
- [x] Every Bee app now reports the store's Shopify plan: "Development" for a
      partner dev store, otherwise `plan.publicDisplayName`, never the app's own
      billing plan (2026-11-26). AI SEO, Subscriptions, Secret Gift and Migrate
      deploy on push. ShootFlo deployed by hand. Invoice needed no change.
- [ ] Deploy the plan fix where a push does not ship it: Reviews API (manual
      "Deploy API to Hetzner"; main also carries 9 undeployed feature commits
      and the 2026-11-19 run failed) and RankFlo (`fab build && fab deploy`).
- [ ] Stores reported before the fix keep their old plan until a shop/update
      or reinstall. 9 storefront-open stores were set to "Basic" as a guess.
- [ ] Insights and the install funnel still count every store. Decide whether
      they move to paying stores once the unknown bucket is small.

## Merchant lifecycle email (moved to Raechly, 2026-09-29)

Removed from this app: outbox, templates, per-app toggles, reply-to column, hourly
cron. Migration `0014` drops them. Journeys in Raechly send these now.

- [ ] Run the one-time import before applying `0014` remotely (it reads
      `apps.support_email`): `node scripts/migrate-bee-merchants.mjs` in the
      raechly.com repo, dry run first.
- [ ] `npm run db:migrate:remote`, then `npm run deploy`.
- [x] Install and uninstall reach Raechly through this app (2026-11-04):
      `src/lib/server/raechly.ts` posts `app_installed` / `app_uninstalled` with
      the app as product, after the install or uninstall is recorded. A re-auth
      or a redelivered webhook sends nothing. Off until `RAECHLY_API_KEY`.
- [x] `wrangler secret put RAECHLY_API_KEY` (Raechly key "Bee apps", 2026-11-05).
- [x] Install and uninstall carry tags for the app (2026-11-05): `app_status` (installed or uninstalled),
      `installed_at`, `uninstalled_at`, `install_count`, kept per product in Raechly, so a shop that left
      and came back reads as installed with its count.
- [x] In-app milestones and their tags go from each app to Raechly directly (owner, 2026-11-05), not
      through `/api/track/event`, which only records usage here. Shootflo first (`services/raechly.server.ts`).
- [x] Safety net (2026-11-05): the daily Partner API sync sends Raechly any install or uninstall from the
      last 3 days that no app reported and no earlier run saw (`sendMissedLifecycleEvents`), a day late at
      most. Shootflo only reported from 2026-10-19 (26 installs in 30 days, 11 reported); since then it
      missed one uninstall (a1ucmf-fe, 23 Oct), and reinstalls on the-bee-store-3 went unreported by
      Shootflo and Bee Subscriptions.
- [ ] Check after the next 03:00 UTC sync: Raechly events with source `bee-affiliates` for any install the
      apps missed; and the first live install since the key went in arrives within a minute.

History of the removed feature:

- [x] `lifecycle_emails` outbox, unique per (install, kind)
- [x] Welcome on install (+15m) and offboarding/churn-survey on uninstall (+1h)
- [x] Per-app toggles + reply-to address, off by default
- [x] Re-checks toggle and install state at send time (no welcome to someone who
      already left; no offboarding to someone who reinstalled)
- [x] Drained by `POST /api/cron/sync` and by a button on Admin → Partner sync
- [x] Set `EMAIL_API_KEY` so these actually send

## Multiple partner accounts

- [x] `partner_accounts` table; `apps.partnerAccountId` links each app to one org
- [x] API tokens stored in D1, masked hint in the UI, never sent to a browser
- [x] Sync loops over every active account with its own credentials, per-account
      resume window and error recorded on the account
- [x] Admin → Partner accounts: connect, edit, rotate token, pause, disconnect
- [x] One-click import of the legacy `PARTNER_ORG_ID` / `PARTNER_API_TOKEN` env vars
- [x] Drop at-rest encryption for stored credentials (see CLAUDE.md → Partner accounts)
- [x] After importing, delete the `PARTNER_*` worker secrets

## App discovery and affiliate opt-in

- [x] Pull every app from the Partner API (`syncApps`) — on connect, on demand
      from the Apps page, and on every cron run
- [x] Discovery never overwrites admin-owned fields (slug, listing URL,
      commission, affiliate opt-in); only the name is refreshed
- [x] `apps.affiliateEnabled` — analytics cover every app, the affiliate program
      is opt-in per app
- [x] Opting in requires an App Store listing URL; opting out stops new referrals
      but leaves existing ones earning
- [x] Every affiliate surface filters on the flag, including `attributeReferral`
- [x] Verified against a live Partner account: discovery, transactions and
      installs all pull real data

## Restricted team access

- [x] `staff` role — read-only, enforced in `hooks.server.ts` (non-GET to `/admin/*` is 403)
- [x] `admin_scopes` — grant a single app or a whole partner account
- [x] `users.viewAffiliateData` — per-person toggle for the affiliate program
- [x] Every admin query filtered by scope; no grants means no data, not all data
- [x] Payouts, partner accounts, team and all writes stay owner-only
- [x] Admin → Team: add staff, grant/revoke, toggle affiliate visibility, promote/demote

## Wire up in each Bee app

- [x] On OAuth install, POST to `/api/track/install` with the captured `ref` plus
      a `shop` object (name, email, ownerName, country, currency, plan). Signed
      with `X-Bee-Signature` HMAC-SHA256 of the raw body using the ingest key
      from Admin → Apps, set in the app as `AFFILIATES_SECRET`.
- [x] On `app/uninstalled`, POST to `/api/track/uninstall`.
- [x] On `shop/update`, POST to `/api/track/shop` so a transferred store picks
      up its new owner's email. Done in Bee Subscriptions; the other apps still
      need the webhook subscription and the call.
- [ ] POST again later with `reason` / `feedback` when a merchant replies to the
      offboarding survey — nothing sends that survey yet, see below.

## Ingest key

- [x] One key for every app and every track endpoint, stored encrypted in
      `settings` so the admin can read it back — a worker secret cannot be
- [x] Generate / reveal / regenerate from Admin → Apps, owner-only and audited
- [x] `/api/cron/sync` accepts it as a bearer token
- [x] `CRON_SECRET` still verifies, so anything already configured keeps working

## App detail page

- [x] `/admin/apps/[id]` — revenue, installs, churn, contactable and referral
      stats for one app
- [x] Four 12-month charts: gross, net, installs, uninstalls
- [x] Every merchant who installed it, newest first, paginated at 25
- [x] Installs/uninstalls come from `install_events`, so a shop that left and
      returned still counts in the month it first arrived
- [x] Merchant filters: search, status, country, plan and referred/organic,
      all combinable and reflected in the URL
- [x] Filter options come from the app's own merchants, so none returns nothing
- [x] Staff outside an app's scope get a 404, not a 403
- [x] App names in the Overview's Revenue by app table link to the app detail page

## Blocking real use

- [x] Ingest key generated in Admin → Apps and set as `AFFILIATES_SECRET` in each
      Bee app
- [x] Affiliate turned on for RankFlo and Shootflo Studio
- [x] Reporter live in all 8 apps — 124 install records, 116 with a contactable
      merchant
- [x] ~~Turn welcome / offboarding email on per app~~ Moved to Raechly journeys;
      no merchant was ever mailed from here.
- [ ] Recruit the first affiliate. The only account is the admin, whose own
      affiliate record still sits on `pending`; 0 referrals and 0 commissions, so
      the attribution path has never run end to end in production.
- [ ] Only 2 Partner transactions exist, so commission generation is effectively
      untested against real billing.
- [x] Re-entered the Partner Access Token; the first manual sync since 2026-09-06
      succeeded on 2026-09-09 and backfilled the gap.
- [x] Restored the ingest key from the plaintext an app still held, so the hint is
      `••••5efa` again and no app needed updating.
- [ ] Delete the `ENCRYPTION_KEY` worker secret once the above is done.
- [ ] Re-run `scripts/backfill-affiliates.mjs` per app to refill merchant contact
      details missed while ingest was failing.

## Sync accuracy (found 2026-09-14, comparing admin vs Partner dashboard)

- [x] Query `RELATIONSHIP_DEACTIVATED` alongside install/uninstall/reactivate.
      A closed or frozen store never fires `RelationshipUninstalled`, so it stayed
      `installed` forever — 27 stale rows, Shootflo reading 27 active against
      Shopify's 18. `install_events.type` gains `deactivated`, `installs.status`
      gains `closed`, and the dashboard has its own Closed column.
- [x] Per-app relationship-event window (`apps.events_synced_at`). The 730-day
      first-run window was per account, so the six apps linked after 2026-09-05
      02:55 inherited a 24-hour window and never saw their history. One backfill
      per run keeps the Workers subrequest cap out of it.
- [x] "Backfill all" on Admin → Sync: one click re-reads every app's full
      install and charge history. One app per request, so the Workers
      subrequest budget always belongs to a single app however deep its
      history; the form resubmits itself until the server reports nothing
      left. (Replaced the date field — a locale-dependent date input
      silently refused to submit.)
- [x] Transaction watermark widened to a 14-day floor. Shopify publishes a
      transaction days after the `createdAt` it stamps on it, so a one-day overlap
      let AppOneTimeSale/788271547 (2026-09-07, $24.27 net) fall behind the
      watermark permanently.
- [x] Ignore `app-review-*.myshopify.com` and `redacted.myshopify.com` at
      `upsertMerchant`, so neither ingest nor sync can create them.
- [x] `internal_shops` remembers every shop that must never become a merchant.
      A pattern alone cannot work: the Partner API reports a shop as a domain
      and a name and never an email, so a reviewer using an ordinary-looking
      domain (`zddnse-by`, `dphutk-fs`, `uvszh1-m5`, `g8db1y-pk`, `5zfdxw-r8`,
      `92yeg1-ts`) is only identifiable from the `@shopify.com` address on the
      app's own install webhook. Remembering the domain there means the nightly
      Partner sync recognises it too. Shopify re-reviews on every submission,
      so the list grows by itself.
- [x] Manual backfill is bounded at two apps per request and reports what is
      left. Running all eight at the full window in one request got the Worker
      killed three apps in, stranding the run row on `running`.
- [ ] Click "Backfill all" once for Bee Apps: six apps pending (RankFlo and
      Shootflo re-queued so the charges lane sees their history — the first
      backfill ran code that read only relationship events). Then verify the
      eight install counts and MRR $209 against the Partner dashboard.
- [ ] App names never refresh for apps with no transactions, so the admin still
      shows "Bee GST Invoice", "Bee Gifting", "Bee Migration" where Shopify has
      "Bee Invoices", "Bee secret gift", "Bee Migrate".

## Committed vs collected revenue

- [x] `app_charges` — one row per Shopify charge id, status folded forward from
      the Partner event trail. `transactions` only carries money Shopify has
      billed, and a subscription bills at the *end* of its 30-day cycle: the
      $200/month Elite Plan approved on 2026-09-12 has `billingOn` 2026-10-12
      and no transaction until then, which is why Shopify's own Earnings column
      reads $48.54 too.
- [x] Charge events ride the existing `app.events` query rather than a second
      request — same connection, one round trip, which matters against the
      Workers subrequest cap.
- [x] Test charges are dropped at sync rather than stored. 281 of the 330 charge
      events across the eight apps are a developer clicking through plans on a
      dev store.
- [x] MRR stat card on the overview top row, MRR column in the per-app table,
      Charges card on app detail. Free tiers are
      recurring charges too, so the subscription count only includes paid ones,
      and a `billingOn` only renders while it is still in the future — Shopify
      stamps it at activation and never refreshes it.
- [ ] First sync after deploy should record committed MRR of $209: Shootflo
      $200 (t4m9kj-bx, Elite Plan, bills 2026-10-12) and RankFlo $9 (di4820-s0,
      Starter). Verify against the dashboard.

## History import

- [x] Per-app CSV import on the app detail page for the Partner dashboard's
      app-history export. The API sync reaches back two years; the export
      carries the app's whole life, so a ten-year-old app backfills from a
      file. Charge ids and timestamps in the CSV are identical to the API's,
      so both sources dedupe against each other. The export also carries the
      shop email — the only signal that identifies a Shopify reviewer store —
      so imports feed `internal_shops` too. Applied 50 shops per request; the
      page re-sends the file with a growing offset until done.

## Subscription analytics (2026-10-02, ideas from PartnerDex)

- [x] Fix MRR: annual plans count 1/12, trials count nothing until the first
      bill is due, frozen charges count nothing. Transactions now store the
      Partner charge id and billing interval.
- [x] `charge_events` raw trail; `app_charges` derived columns (interval,
      monthly amount, paid_at, trial status, churn reason, replaced charge)
- [x] Plan changes (cancel + activation within 60s) are upgrades or downgrades,
      not churn; a plan change inside a trial continues the same trial
- [x] `subscription_events` ledger with signed MRR deltas, rebuilt per shop on
      every sync, CSV import and uninstall webhook
- [x] Admin → Subscriptions: MRR, ARR, ARPU, LTV, revenue / subscription /
      install churn, trial conversion, 12-month MRR chart and movement table
- [x] App page: MRR chart, install funnel, trial and churn detail on charges
- [x] Slack alerts (Admin → Integrations): subscriptions, trials, reviews,
      affiliate sign-ups / claims / referrals, sync failures. Deduped per fact.
- [x] App Store reviews (Admin → Reviews): daily sweep, removed reviews kept,
      matched to merchants by store name, manual linking
- [x] GA4 BigQuery listing traffic feeds the funnel's first two steps
- [x] Data checks on Partner sync: ledger MRR vs charge MRR, sales with no
      charge, charges with no history; "Rebuild subscriptions" button
- [x] Sidebar no longer highlights Overview on every admin page
- [ ] Apply `0015` remotely before pushing: `npm run db:migrate:remote`
- [ ] After the first cron (or "Rebuild subscriptions"), check Data checks shows
      no gaps and MRR matches the Partner dashboard
- [ ] Click "Backfill all" so older charges get their exact event trail
      (the migration seeds an approximate one from the current rows)
- [ ] Add a Slack incoming webhook on Admin → Integrations
- [ ] Add App Store listing URLs for apps that have none (Bee AI SEO) so their
      reviews are read
- [ ] GA4: put a measurement ID on each listing, link GA4 to BigQuery (daily),
      then add the service account and each app's dataset on Integrations
- [x] Partner API: usage charges, credits (`AppSaleCredit` + `CREDIT_APPLIED`),
      capped-amount alerts
- [x] Admin → Insights: revenue by type, weekly cash, billing due in 30 days,
      MRR by plan, time to first payment and to cancel, install and revenue
      retention cohorts, breakdowns by country / Shopify plan / currency,
      uninstall reasons, traffic sources, search terms, keyword ranks,
      competitors, active shops, activation, at-risk shops
- [x] App Store keyword ranks and competitor ratings, daily
- [x] GA4: traffic sources and search terms, shared-property support, two-month
      refresh to keep BigQuery inside its free tier
- [x] `/api/track/event` ingest, activation event per app, Activated funnel step
- [ ] Add `trackUsage` (snippet on Integrations) to each Bee app and set
      `AFFILIATES_APP_SLUG`; pick each app's activation event
- [x] Subscriptions → Latest changes: a trial converting shows one row
      ("Trial converted +$9.99"), not a second "New subscription" row
- [x] Insights → MRR by plan counts only charges that bill something, like
      Paying shops on Subscriptions does
- [x] Dark theme everywhere (`class="dark"` on `<html>`); status badges,
      banners and coloured text have dark variants
- [ ] Look over the admin and portal pages in dark and fix anything that
      reads badly; only the login page was checked
- [x] Search terms: 24 keywords added (3 per app), 2026-11-17
- [ ] Check the 03:00 cron still finishes with 24 keywords: each one costs up
      to 3 App Store fetches in the same request as the Partner sync
- [ ] Add competitors on Integrations
- [ ] Affiliate-facing funnel per referral link: clicks → installs → trial → paid

## Admin redesign (shadcn-svelte dashboard-01)

- [x] Inset sidebar with grouped navigation (main, Customers, Affiliate program,
      settings pinned to the bottom) and the account menu in the footer
- [x] Site header with sidebar toggle, page name and a read-only badge for staff
- [x] Stat cards in the dashboard-01 style with trend badges; overview shows MRR,
      revenue, live installs and merchants with month-on-month change
- [x] Interactive installs vs uninstalls area chart (3 months / 30 days / 7 days)
- [x] getbee.app bee mark in indigo (#4f46e5) for the logo, favicons, touch
      icon and web manifest, so this app is told apart from getbee.app's orange
- [ ] Move the affiliate portal (`/app`) onto the same shell
- [ ] dashboard-01's drag-to-reorder data table was left out; adopt it if a
      table needs column toggles or row selection

## Abuse signals

- [ ] Three Shootflo shops share the disposable-mail domain `emailinbo.live`
      with 10-hex-character random local parts, all named "My Store", all
      Germany, all Regular plan, installed 2026-08-08 / 08-10 / 08-17, all still
      installed with zero transactions: `tfs0m1-rp`, `1ptb0y-xt`, `0qpkh0-by`.
      A fourth, `g122ss-j1`, uses `difav40942@afterdo.com`. Shootflo sells
      credit packs, so fresh stores on the free tier are worth something.
      `internal_shops` is the mechanism if these should stop counting.

## Next

- [x] Daily-installs line chart on the admin overview: one series per app,
      last 30 days, zero-filled so quiet days touch the baseline. Legend
      carries each app's 30-day total.
- [x] Live-installs chart under the daily one, sharing its legend: how many
      installs each app still has, walked back from today's `status = 'installed'`
      count so the last point always matches the tables. No cross-app total line
      on either chart — a sum of installs-ever was the wrong number and it
      flattened every app against it.

- [ ] Merchant detail page (timeline of install events, revenue, emails sent)
- [ ] Let staff export the app analytics they can see (CSV)
- [ ] Per-app staff notes / annotations on revenue dips
- [ ] Structured churn reasons instead of free-text, so they can be charted
- [ ] Affiliate marketing assets page (banners, copy blocks, UTM builder)
- [ ] Payout provider integration (PayPal / Wise) instead of manual "mark paid"
- [ ] Fraud checks: self-referral, duplicate shop domains, click stuffing
- [ ] More developer tooling beyond the affiliate program

## Agency listing enrolment (Dec 16, 2026)

- [x] `POST /api/enroll/agency` (signed like the ingest webhooks): getbee.app calls it when someone verifies they run an agency listing. Creates or approves the affiliate, leaves rejected and suspended alone, refuses staff addresses, returns the referral links
- [x] Set the same ingest key as `AFFILIATES_SECRET` on the getbee.app worker (Dec 17, 2026)

## Merchants: recent uninstalls (Dec 21, 2026)

- [x] Admin → Merchants with status "Uninstalled" sorts by the date the shop left, newest first. It sorted by install date, so a shop that installed in October and left yesterday sat deep in the list. The date column shows "Left" with the install date under it
- [x] "Recent uninstall feedback" sorts by uninstall date before taking the top 10
- [ ] "Store closed" rows have no `uninstalled_at`, so that view still sorts by install date. Sort it by the `deactivated` event time if it matters
