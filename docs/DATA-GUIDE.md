# Data guide

All content lives in `web/data/`. Edit JSON, run `npm run check`, commit. No code changes are needed.

## universities.json
```json
{
  "id": "uj",                      // lowercase, unique, matches logo file name
  "shortName": "UJ",               // short code shown in the UI
  "name": "University of Johannesburg",
  "logo": "assets/logos/uj.webp",
  "website": "https://www.uj.ac.za",  // homepage = last-resort fallback link
  "links": {
    "prospectus": [ { "url": "https://...", "source": "where you found it" } ],
    "apply":      [ ... ],
    "status":     [ ... ]
  },
  "applicationFee": { "free": true, "note": null, "source": "..." }  // free: true | null (unknown)
}
```
* List the **best link first**; add alternatives after it. The checker picks the first that works.
* Prefer stable landing pages (e.g. "apply" or "prospectus" page) over deep portal URLs or year-stamped PDFs - those break every year.
* Use only **official** university domains. (The v2 site pointed some prospectus links at third-party sites.)
* `applicationFee.free` must be re-verified every application cycle; use `null` when unsure, never `false` unless confirmed.

## programmes/ (Course Finder data)
Real first-year programmes, one file per university: `web/data/programmes/<id>.json`, listed in `programmes/index.json`.
Every programme is transcribed from the university's **official** prospectus for that intake and links back to the page it came from.
```json
{ "id": "tut-dip-computer-science", "name": "Diploma in Computer Science", "type": "diploma",
  "faculty": "...", "years": 3, "closing": "2026-09-30", "campuses": ["Soshanguve South"], "page": 13,
  "routes": [
    { "aps": 26, "subjects": [ { "anyOf": ["English"], "level": 4 }, { "anyOf": ["Mathematics", "Technical Mathematics"], "level": 5 } ] },
    { "aps": 28, "subjects": [ { "anyOf": ["English"], "level": 4 }, { "anyOf": ["Mathematical Literacy"], "level": 7 } ] } ] }
```
* `type`: degree, extended-degree, diploma, extended-diploma, higher-certificate.
* A **route** is one complete way to qualify (minimum APS + subjects). The learner qualifies if any route is met.
* `level` is the NSC achievement level (4 = 50-59%). Other requirement kinds: `{ "otherLanguage": true, "level": 4 }` (a language other than English) and `{ "anyOther": 2, "level": 4 }` (any 2 more subjects).
* `apsRule` (file level) says how that university counts APS - see `APS_RULES` in `web/js/match.js`. Add a rule only after confirming it in the prospectus.
* DSL extras: `En:5/hl4` (English FAL level 5 or Home Language level 4), `EnHL:4` (Home Language only), `*3:4` (any 3 more subjects at level 4), `Lang:4` (a language other than English), APS `-` (none stated / not calculated by the site), `none` (no subject requirements), and per-line options `type=access-programme`, `page=N`, `url=...`, `rec=...`, `note=...`.
* If a university uses an APS method you cannot confirm from its own documents, use APS `-` and put its stated figure in `note=` - never guess the method.
* **How to add or update a university:** transcribe the prospectus tables into `data-src/programmes/<id>.dsl` (format at the top of `tut.dsl`) with a `<id>.meta.json`, run `npm run build-programmes -- <id>`, add it to `programmes/index.json`, then `npm run check`. Check every number against the PDF - learners rely on it.

## subjects.json / tvet.json
Plain lists. TVET entries: `{ id, name, province, website }`.

## link-status.json (generated - do not edit)
Written by `scripts/check-links.mjs`. Keys: `<uni-id>.<prospectus|apply|status|website>` and `tvet.<id>`.

## Yearly checklist
1. Update prospectus/apply/status links; run `npm run check-links`.
2. Re-verify the no-fee list and application opening/closing dates (Phase 2 `deadlines`).
3. Update `lastmod` in `web/sitemap.xml`.

## Fixing dead links
```bash
npm run check-links                       # writes web/data/link-status.json, lists DEAD links
npm run discover-links                    # scans homepages for replacements (report only)
npm run discover-links -- --only=ru,uct   # limit to some universities
npm run discover-links -- --write         # append verified candidates to universities.json
npm run check-links && npm run validate
```
* Results are grouped as **OK**, **bot-blocked** (kept), **UNREACHABLE** (timeout/TLS/5xx - could be temporary, so the site keeps the existing link) and **DEAD** (404/410 or the domain does not exist - the site switches to another candidate or the homepage). The checker also retries the `www.`/non-`www.` variant automatically.
* Some SA university servers send an incomplete certificate chain (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`). Browsers handle this, so the checker looks up the real page status anyway and marks the result `tlsChain: "incomplete"` - a 404 behind it is still reported as DEAD.
* Third-party "prospectus download" sites are not allowed as candidates - they go offline, add ads, and can be out of date.
* `npm run fix-candidates` removes wrongly discovered links (e.g. a Fees PDF saved as a prospectus).
* `404/410` = the page is gone; replace it with a stable landing page.
* TVET domains that fail DNS (`ENOTFOUND`) usually have the wrong domain in `tvet.json` - search for the college's current website and correct it.
* Always eyeball discovered links before committing.

## TVET colleges and Coltech portals
Many TVET colleges run applications through **Coltech**, a student-management system. Each college has its own address (`college.coltech.co.za`) where learners register, apply, upload documents and check their application status - so one portal link serves both "Apply online" and "Check status".
* Optional field in `tvet.json`: `"portal": { "type": "coltech", "url": "https://motheo.coltech.co.za/", "source": "..." }`
* `npm run discover-coltech` reads each college website for its Coltech link (report only); add `-- --guess` to try guessed sub-domains, `-- --write` to save.
* The validator only accepts `*.coltech.co.za` for Coltech portals, to protect learners from look-alike fake application sites.
* Subdomain names are not uniform (South Cape uses `scc`), so always prefer links found on the college's own website.

## Application calendar (`web/data/calendar.json`)
The Course Finder banner updates itself from the programme closing dates. `calendar.json` only holds what those files cannot give:
- `nsfas` - the NSFAS application window (`year` = the academic year funded). Update it when NSFAS/DHET announce the next cycle (usually around September).
- `late` - late or space-available application windows, one entry per university (`university` = id from `universities.json`). Add them in January as universities announce them; leave `opens`/`closes` as `null` until dates are published. Entries disappear from the banner by themselves after `closes`.
- `placementHelp` - the DHET CACH service, shown January to March.
Only use official sources (the university, NSFAS, DHET or gov.za) and put the link in `source`. `npm run validate` checks dates and links.
