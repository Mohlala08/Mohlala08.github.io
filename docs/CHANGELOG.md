# Changelog

## 3.9.0 - Search engines and sharing (2026-11-29)
- Site name is now "Elevate University Preparations" everywhere (header, titles, footer).
- Every page has a descriptive title and description, a canonical link, Open Graph/Twitter tags with a share image (`assets/og-image.png`, 1200x630) and `lang="en-ZA"`; the home page carries schema.org WebSite, Organization and WebApplication data. Sitemap dates refreshed.
- Small phones: the full name stacks under the wordmark so the menu button always fits.

## 3.8.0 - Self-updating application banner (2026-11-29)
- The Course Finder banner now works out where we are in the application year from the programme closing dates: "applications are open, closing next: ...", "most have closed, still open: ...", then late and space-available options after everything closes, and "applications for next year are coming up" once the cycle ends. It counts down ("closes tomorrow") and never shows stale dates.
- New `web/data/calendar.json` for dates the programme files cannot give: NSFAS opening/closing (2027: 18 Sep - 31 Oct 2026, from gov.za), late-application windows (UJ late enquiries listed, dates not yet announced) and the DHET CACH placement service (shown January-March). Official sources only; the validator checks every date and link.
- UMP: closing date 30 November 2026 and no application fee from 2027, from UMP's Online Applications page.
- Footer now reads "Elevate University Preparations. Free for every learner."

## 3.7.0 - Launch safety and redesign (2026-11-29)
### Launch safety
- Deploy runs on `master` (was `main`, which would never have deployed). New `npm run build` publishes `_site/` with every CSS/JS/data URL stamped with the commit id, so returning visitors never mix cached old files with new ones.
- Data loading retries once on a weak connection; if one university's file fails, the Course Finder still works for the others and says which one is missing; if core data fails, every page shows a "Try again" message instead of a blank page.
- Old v2 addresses `EvaluateUniPrep.html` and `coll.html` now redirect to the No Application Fee and TVET pages.
### Fixes
- Phones: the marks form no longer runs off the right edge (long subject names), the header no longer overlaps the page title.
- NWU data: 51 garbled course names (PDF table text run together) rewritten, with subject combinations moved to the note; campuses now shown properly instead of "NWU"; 12 BEd specialisations now check their subject requirement (e.g. Physical Sciences 4 for the Physical Science teaching option) instead of only mentioning it in the note.
### Design
- New look: warm paper background, serif headings, a text wordmark, one green and one ochre accent, thin borders instead of shadows. Still no web fonts (fast on mobile data).
- Course cards show their status with a coloured edge (green = you qualify, ochre = almost) instead of rows of badges. University cards drop the now-redundant "In Course Finder" badge.
- The APS box shows one number; each university's own method is folded away under "Some universities count differently". Course coverage is one line.
- Plainer page wording and a fuller footer (about, links, last-checked date).

## 3.6.0 - Course Finder: all 26 universities (2026-11-29)
- Added UJ (179), UWC (39), UNIZULU (104) and SPU (19): 1,947 programmes across all 26 public universities.
- UJ: from the 2027 Undergraduate Prospectus (PDF supplied by the site owner, same file as on uj.ac.za); every programme links to its prospectus page.
- UWC: from the "Admissions Criteria for 2027" brochure (supplied by the site owner). New `uwc` rule: English and Mathematics 1-15, Life Orientation 1-3, another language + 3 best other subjects 1-8 (Maths Literacy counts as an "other" subject, per UWC's online calculator).
- UNIZULU and SPU: no 2027 documents yet, so their 2026 brochure/prospectus is used. Cards for these universities say so, and the course list marks them "2026 requirements". UNIZULU uses the 8-point method (same as MUT). SPU does not say how many subjects its points use, so its APS is shown as a note and only subject requirements are matched.
- Build script: "BA (...)" and "BCom (...)" now expand to "Bachelor of Arts in ..." / "Bachelor of Commerce in ..." (fixed two NWU names that read "Bachelor of A").
- Programme cards hide the duration when a prospectus does not give one.

## 3.5.0 - Course Finder wave 3, part 3 (2026-11-30)
- Added UNISA (169), UFH (44) and SMU (17): 1,606 programmes across 22 universities.
- UNISA: taken from each qualification's own admission page (APS and percentage requirements, with Maths or Maths Literacy routes). The 214 Bachelor of Arts two-major combinations with identical requirements are grouped into one entry. Diploma in Explosives Management is left out because it needs employer pre-approval.
- UFH: no 2027 prospectus PDF is published, so the data comes from UFH's live course pages. New `ufh` rule: all 7 subjects including Life Orientation. Where UFH lists the same course twice with different APS (probably the extended programme), both routes are kept with a note.
- SMU: from the 2026/2027 prospectus PDF behind SMU's online flipbook. New `smu` rule (7 subjects including Life Orientation; the Emergency Medical Care diploma and higher certificate use 6 subjects). Application fee recorded as R300.
- Still not included: UJ and UWC (websites block automated access); UniZulu and SPU (only 2026 documents published).

## 3.4.0 - Course Finder wave 3, part 2 (2026-11-29)
- Added NMU (120), WSU (93), UKZN (64), UL (54), UMP (22) and Rhodes (15) - 1,376 programmes across 19 universities.
- New scoring rules from each university's own document: NMU Applicant Score (sum of 6 percentages, out of 600), Rhodes (percentage / 10), UMP (Life Orientation counted at half). WSU uses the same 8-point scale as MUT.
- Not yet included, and why: UJ and UWC (websites block automated access); UFH and UniZulu (only 2026 documents published so far); SPU and SMU (2027 prospectus only available as an online flipbook); UNISA (qualification-by-qualification admission, needs its own approach).

## 3.3.0 - Course Finder wave 3, part 1 (2026-11-29)
- Added Univen (80), Stellenbosch (61), UFS (66), UCT (26 programme groups), UP (81), Wits (69) and NWU (262) - 1,008 programmes across 13 universities.
- New scoring rules, each taken from the university's own document: UFS AP (+1 for LO), Wits (best 7 incl. LO, +2 for English/Maths), UCT FPS (percentages out of 600; Science doubles Maths and Physical Sciences), Univen (mark/10), Stellenbosch NSC average.
- Engine: exact-percentage requirements (incl. English HL/FAL %), per-programme scoring rule, scale-aware "Almost there", pass-type override.
- Results are shown 40 at a time ("Show more") so phones stay fast.
- Not yet included: UJ and UWC (their websites block automated access), and NMU, Rhodes, UFH, UL, UniZulu, WSU, SPU, UMP, SMU, UNISA, UKZN.

## 3.2.0 - Course Finder wave 2: universities of technology (2026-11-29)
- Added MUT (30), DUT (85), VUT (41), CPUT (50, partial) and CUT (33, partial) - 363 programmes in total with TUT.
- Engine: English Home Language vs First Additional Language levels, access/bridging courses (MUT engineering access courses, DUT Accounting Bridging Course), NSC Bachelor's/Diploma pass check, courses without a stated APS, MUT 8-point APS scale.
- CPUT and CUT use their own APS methods (CPUT "Method 2", CUT scoring scale / M-Score) that are not published clearly, so the site matches their subject requirements and shows their APS figure as a note instead of guessing.
- Programmes link to their exact prospectus page, or to their own requirements page (VUT, CPUT, CUT).

## 3.1.0 - Course Finder, redesign, My Applications (2026-11-29)
- **Course Finder** replaces the old generic 11-"faculty" table: real programmes from official prospectuses, including diplomas, extended programmes and higher certificates. Wave 1: TUT 2027 (124 programmes).
- Matching supports alternative routes (e.g. Maths 5 / APS 26 or Maths Literacy 7 / APS 28), per-university APS rules, "Almost there" results, closing dates, campuses and a link to the exact prospectus page.
- **My Applications**: on-device tracker (status, reference number, date, notes, documents checklist, backup/restore). No account; nothing is sent to a server.
- New professional design (mobile-first, no frameworks or web fonts), new Universities page, restyled TVET and no-fee pages, saved marks.
- `build-programmes` script + `data-src/` transcriptions; validator checks programme files.

## 3.0.3 - Link repair (2026-11-27)
- Fixed every dead university link (15 dead + 2 hidden behind certificate errors): UCT, SU, Wits, UKZN, NMU, UFS, UFH, UniZulu, MUT, TUT, WSU, SMU, SPU, UMP, Univen, DUT. All replacements are on official domains and were opened by hand.
- Stellenbosch moved from `sun.ac.za` to `su.ac.za` - website and links updated.
- Removed all third-party links (studentroom, prepforuni, apply.org.za, eafinder, applyuni, bit.ly) - one bit.ly link went through a staff Outlook safe-link.
- Checker: sites with an incomplete certificate chain (browsers open them fine, Node does not) are now checked for their real status instead of being marked unreachable. Marked `tlsChain: "incomplete"` in `link-status.json`.
- TVET: 8 more Coltech portals (Boland, Elangeni, Esayidi, Flavius Mareka, Lephalale, Mnambithi, Sekhukhune, Taletso) - 27 of 50 colleges now have one. No universities use Coltech.

## 3.0.2 - TVET Coltech portals (2026-11-27)
- TVET cards show **Apply online** and **Check status** buttons that open the college's Coltech portal; portals are link-checked weekly.
- `discover-coltech` script, validator guard for `*.coltech.co.za`.

## 3.0.1 - Link tooling (2026-11-27)
- Checker: longer timeouts, retries, www/non-www fallback, `--only`, new **unreachable** class (network errors no longer replace a link).
- `discover-links` finds replacement links from university homepages; wrong kinds (fees, status, international) are filtered; `fix-candidates` cleans earlier mistakes.
- TVET: corrected websites for Esayidi, Mopani South, Motheo, Nkangala, Sekhukhune, Umgungundlovu (old domains did not exist).

## 3.0.0 - Phase 1 restructure (2026-11-27)
### Changed
- Split the 34 KB `index.html` into `web/` with `css/`, `js/` modules and `data/` JSON.
- University data now lives once in `universities.json`; `no-fee.html` and `index.html` render from it (previously two diverging copies with different links).
- TVET page rendered from `tvet.json`.
- Analytics now loads only after the visitor consents.
- Site deployed from `web/` via GitHub Actions.
### Added
- Candidate links with automatic fallback + weekly link checker.
- `validate-data`, unit tests for APS logic, dev server.
- Input validation (0-100 marks, no duplicate subjects), per-subject APS breakdown, warning for fewer than 6 subjects.
- README, DATA-GUIDE, ARCHITECTURE, ROADMAP; robots.txt; full sitemap.
### Fixed
- Faculty table referenced university code `SBU`, which does not exist, so it was silently dropped from results. Removed (add the correct institution back if one was intended).
- Prospectus link for Stellenbosch used plain `http://`.
- Duplicate `</body>` tag.
### Removed
- Unreferenced files: `OIP.webp`, `kao.webp`, `kas.webp`, `main.jpg`, `baasetsana`, empty `styles.css`.
### Known issues
- Faculty requirements are generic estimates, not real per-university rules.
- Many legacy links still need the first link-check run to learn which are dead (third-party sites were used for some prospectuses).
