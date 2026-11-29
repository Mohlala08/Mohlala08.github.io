# Roadmap

## Phase 1 - Clean-up and restructure  (done)
- [x] Data moved out of HTML into JSON; one source of truth (was duplicated in two pages)
- [x] CSS / JS / data / assets separated; shared header & footer
- [x] Link candidates + weekly link checker + homepage fallback
- [x] Data validator, unit tests, GitHub Actions deploy
- [x] Consent-based analytics; sitemap/robots; accessible labels
- [x] Fixed: orphan code `SBU`, duplicate subjects, no mark validation, unsafe `innerHTML`

## Phase 2 - Backend + notifications
- [ ] Supabase project, tables, RLS, VAPID keys
- [ ] `/subscribe`, `/unsubscribe`, `/send-reminders` functions
- [ ] Service worker, manifest, install prompt, "follow universities" UI
- [ ] Deadlines data for the next intake (researched from official pages, each with a source)
- [ ] Admin screen for deadlines

## Phase 3 - Accuracy and features
- [x] Real programme requirements (Course Finder) - TUT done; other universities in waves
- [ ] Per-university APS rules for every university as its data is added
- [ ] "What-if" marks, compare universities, course finder
- [x] Application checklist + saved shortlist (My Applications, on-device)
- [ ] Optional accounts to sync My Applications across devices (needs privacy policy + consent - POPIA)
- [ ] NSFAS / bursary finder, TVET programmes
- [ ] Offline support, dark mode, additional languages
