// Fails (exit 1) if the data files are inconsistent. Runs in CI before every deploy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const read = f => JSON.parse(fs.readFileSync(path.join(WEB, 'data', f), 'utf8'));
const universities = read('universities.json');
const subjects = read('subjects.json');
const tvet = read('tvet.json');
const errors = [];
const err = m => errors.push(m);
const isHttps = u => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };

const ids = new Set(), codes = new Set();
for (const u of universities) {
  if (ids.has(u.id)) err(`Duplicate university id: ${u.id}`);
  ids.add(u.id); codes.add(u.shortName);
  if (!fs.existsSync(path.join(WEB, u.logo))) err(`${u.id}: logo file missing (${u.logo})`);
  if (!isHttps(u.website)) err(`${u.id}: website must be an https URL`);
  for (const kind of ['prospectus', 'apply', 'status']) {
    const list = u.links?.[kind];
    if (!Array.isArray(list) || list.length === 0) { err(`${u.id}.${kind}: needs at least one candidate link`); continue; }
    list.forEach(c => { if (!isHttps(c.url)) err(`${u.id}.${kind}: not a valid https URL -> ${c.url}`); });
  }
}
// Programme files (real per-programme requirements, one file per university)
const TYPES = new Set(['degree', 'extended-degree', 'diploma', 'extended-diploma', 'higher-certificate', 'access-programme']);
const RULES = new Set(['standard', 'tut', 'mut', 'univen', 'average', 'ufs', 'uct', 'uct-science', 'wits', 'nmu', 'ru', 'ump', 'ufh', 'smu', 'uwc']); // must match APS_RULES in web/js/match.js
let programmeCount = 0;
for (const entry of read('programmes/index.json')) {
  const d = read(`programmes/${entry.file}`);
  const where = `programmes/${entry.file}`;
  if (!ids.has(d.university)) err(`${where}: unknown university id ${d.university}`);
  if (!RULES.has(d.apsRule)) err(`${where}: unknown apsRule ${d.apsRule}`);
  if (!isHttps(d.source?.url)) err(`${where}: source.url must be the official https prospectus link`);
  const pids = new Set();
  for (const p of d.programmes) {
    programmeCount++;
    const at = `${where} "${p.name}"`;
    if (pids.has(p.id)) err(`${at}: duplicate id ${p.id}`); pids.add(p.id);
    if (!TYPES.has(p.type)) err(`${at}: bad type ${p.type}`);
    if (p.closing && !/^\d{4}-\d{2}-\d{2}$/.test(p.closing)) err(`${at}: closing must be YYYY-MM-DD`);
    if (!p.routes?.length) err(`${at}: needs at least one route`);
    for (const r of p.routes || []) {
      if (r.aps !== null && !(r.aps >= 10 && r.aps <= (/average|uct|nmu/.test(p.apsRule || d.apsRule) ? 800 : 60))) err(`${at}: APS ${r.aps} out of range (use null if the prospectus states none)`);
      for (const q of r.subjects) {
        if (q.level !== null && !(q.level >= 1 && q.level <= 7)) err(`${at}: level ${q.level} must be 1-7`);
        for (const s of q.anyOf || []) if (s !== 'English' && !subjects.includes(s)) err(`${at}: unknown subject "${s}" (add it to subjects.json or fix the spelling)`);
      }
    }
  }
}
const tIds = new Set();
for (const c of tvet) {
  if (tIds.has(c.id)) err(`Duplicate TVET id: ${c.id}`);
  tIds.add(c.id);
  if (!isHttps(c.website)) err(`TVET ${c.id}: website must be https`);
  if (c.portal) {
    if (!isHttps(c.portal.url)) err(`TVET ${c.id}: portal must be https`);
    else if (c.portal.type === 'coltech' && !new URL(c.portal.url).hostname.endsWith('.coltech.co.za')) err(`TVET ${c.id}: Coltech portal must be on *.coltech.co.za (got ${c.portal.url})`);
  }
}
// Calendar (NSFAS + late-application dates for the Course Finder banner) - official sources only
const cal = read('calendar.json');
const isDate = v => v === null || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)));
if (cal.nsfas) {
  const n = cal.nsfas;
  if (!Number.isInteger(n.year)) err('calendar.json nsfas.year must be a year');
  if (!isDate(n.opens) || !isDate(n.closes)) err('calendar.json nsfas.opens/closes must be YYYY-MM-DD or null');
  if (n.opens && n.closes && n.opens > n.closes) err('calendar.json nsfas: opens is after closes');
  if (!isHttps(n.source)) err('calendar.json nsfas.source must be an official https link');
}
for (const l of cal.late || []) {
  const at = `calendar.json late "${l.university}"`;
  if (!ids.has(l.university)) err(`${at}: unknown university id`);
  if (!isDate(l.opens) || !isDate(l.closes)) err(`${at}: opens/closes must be YYYY-MM-DD or null`);
  if (l.opens && l.closes && l.opens > l.closes) err(`${at}: opens is after closes`);
  if (!l.label) err(`${at}: needs a label`);
  if (!isHttps(l.url) || !isHttps(l.source)) err(`${at}: url and source must be https`);
}
if (cal.placementHelp && !isHttps(cal.placementHelp.url)) err('calendar.json placementHelp.url must be https');
if (errors.length) { console.error(`\nData validation FAILED (${errors.length}):\n - ` + errors.join('\n - ')); process.exit(1); }
console.log(`Data OK: ${universities.length} universities, ${programmeCount} programmes, ${subjects.length} subjects, ${tvet.length} TVET colleges.`);
