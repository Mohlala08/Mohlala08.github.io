# Architecture

## Phase 1 - Static front-end (done)
GitHub Pages serves `web/`. Pages are static HTML that load ES modules and JSON from `web/data/`.
```
browser -> index.html -> js/app.js -> data/*.json (+ link-status.json)
                                   -> js/aps.js  (pure logic, unit-tested)
```
CI (`deploy.yml`) validates data, runs tests, builds `_site/` with versioned asset URLs (`scripts/build-site.mjs`), then publishes it. The site is fully static (GitHub Pages CDN); all matching runs in the browser, so traffic spikes need no server capacity. Pages degrade gracefully: data is retried once, a failed university file is skipped with a notice, and a failed core file shows a "Try again" message. A weekly job (`link-check.yml`) refreshes `link-status.json`.

## Phase 2 - Backend and push notifications (planned)
GitHub Pages cannot run server code, so the backend is a separate service. Recommended: **Supabase** (free tier, Postgres + Edge Functions + scheduled jobs, no server to keep awake). A Node/Express API on Render or Railway is a drop-in alternative.

```
Browser (PWA + service worker) --subscribe--> Edge Function /subscribe --> Postgres
pg_cron (daily, 06:00 SAST) --> Edge Function /send-reminders --> Web Push service --> user's device
Admin (you) --> admin page / SQL --> deadlines table
```

### Tables
| Table | Columns |
|---|---|
| `deadlines` | id, university_id, intake_year, kind (`opens`/`closes`/`late_closes`), date, source_url, verified_at |
| `subscriptions` | id, endpoint, p256dh, auth, universities text[], reminder_days int[], created_at |
| `notification_log` | subscription_id, deadline_id, days_before, sent_at (unique on all three - prevents duplicates) |

### Notification rules (default)
* "Opens soon": 7 days and 1 day before an `opens` date, plus on the day.
* "Closing": 30, 14, 7, 3 and 1 days before a `closes` date.
* Users choose which universities to follow; subscription is anonymous (no name/email needed).
* A subscription is deleted automatically when the push service answers 404/410.

### Browser side
* `sw.js` service worker handles `push` and `notificationclick`.
* A "Get deadline alerts" button calls `Notification.requestPermission()` then `pushManager.subscribe()` with the VAPID public key, and POSTs the subscription to the API.
* **iPhone/iPad:** web push only works after the user installs the site to the Home Screen (iOS 16.4+), so a web app manifest and install prompt are part of Phase 2.
* Optional fallback for users who decline push: email or WhatsApp reminders.

### Data integrity (important)
Alerts are only as good as the dates. Every deadline row needs a `source_url` pointing to the university's own page and a `verified_at` date. Dates are entered/reviewed by an admin - they are never scraped and sent blindly - and the service can append "check the university website" to every alert.

### Security / privacy
* VAPID private key and service-role key live only in server secrets, never in `web/`.
* Rate-limit `/subscribe`; validate endpoint URLs; store the minimum (POPIA).
* Analytics load only after consent (already implemented).
