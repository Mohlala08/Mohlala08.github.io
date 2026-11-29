# Elevate University Preparations

A free tool for South African Grade 12 learners: calculate your **APS**, find the real degrees, diplomas, extended programmes and higher certificates you qualify for, track your applications, and jump straight to each university's **prospectus**, **application** and **status-check** pages. Also lists TVET colleges and universities advertising no application fee.

Live site: https://mohlala08.github.io

## Version history
| Version | What it did |
|---|---|
| v1 | Plain HTML + CSS. Apply to a university and download its prospectus. |
| v2 | Added the APS calculator and faculty recommendations, no-fee list, TVET list, analytics. |
| **v3** (this restructure) | Data-driven project, self-healing links, tests, CI/CD, consent-based analytics. **Phase 2:** backend + push notifications for application dates. |

## Project layout
```
web/                 The static site (what gets published)
  index.html (Course Finder), universities.html, tvet.html, no-fee.html, applications.html (My Applications)
  css/styles.css
  js/                ES modules: aps.js (logic), data.js, ui.js, layout.js, analytics.js, page entry files
  data/              universities.json, programmes/ (Course Finder), subjects.json, tvet.json, link-status.json (auto-generated)
data-src/            prospectus transcriptions -> npm run build-programmes -- <id>
  assets/logos/
scripts/             dev-server, validate-data, check-links
tests/               unit tests (node:test, no dependencies)
backend/             Phase 2 - notifications API (see docs/ARCHITECTURE.md)
docs/                ARCHITECTURE, DATA-GUIDE, ROADMAP, CHANGELOG
.github/workflows/   deploy.yml (CI + Pages), link-check.yml (weekly)
```

## Run locally
Requires Node 20+.
```bash
npm run dev          # http://localhost:8000
npm run check        # validate data + run tests
npm run check-links  # check every link (needs normal internet access)
```
No build step and no dependencies - the site is plain HTML/CSS/JS modules.

## Deploy
Pushes to `master` run `npm run check`, then `npm run build` copies `web/` to `_site/` and stamps every CSS/JS/data URL with the commit id (so phones never mix old and new files after an update), and `_site/` is published to GitHub Pages.

**One-time setup before the first push:** GitHub → Settings → Pages → Source: **GitHub Actions**. (With the old "deploy from branch" setting the site would serve the repository root, which no longer has an `index.html`.)
One-time setup: **Settings -> Pages -> Source: GitHub Actions**.

## How links stay alive
Every university link has one or more *candidate* URLs in `universities.json`. A weekly job tests them, records which one works in `web/data/link-status.json`, and the site uses the first working candidate - or falls back to the university's homepage. Some sites block bots (HTTP 403/429); those are marked *uncertain* and kept. See `docs/DATA-GUIDE.md`.

## Disclaimer
APS rules and admission requirements differ per institution and change every year. This site is a guide only; always confirm with the university.
