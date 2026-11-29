// Converts a hand-transcribed prospectus (data-src/programmes/<id>.dsl) into web/data/programmes/<id>.json.
// Format is documented at the top of each .dsl file and in docs/DATA-GUIDE.md.
import fs from 'node:fs';
// Usage: npm run build-programmes -- tut   (reads data-src/programmes/tut.dsl + tut.meta.json)
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const id = process.argv[2];
if (!id) { console.error("Usage: npm run build-programmes -- <university-id>"); process.exit(1); }
const src = path.join(ROOT, "data-src/programmes", `${id}.dsl`);
const out = path.join(ROOT, "web/data/programmes", `${id}.json`);
const meta = fs.readFileSync(path.join(ROOT, "data-src/programmes", `${id}.meta.json`), "utf8");
const M = JSON.parse(meta);
const ABBR = { En: ['English'], Ma: ['Mathematics', 'Technical Mathematics'], ML: ['Mathematical Literacy'], PS: ['Physical Sciences', 'Technical Sciences'],
  AnyLang: ['English', 'Afrikaans', 'IsiZulu', 'IsiXhosa', 'Sepedi', 'Setswana', 'Sesotho', 'Xitsonga', 'Tshivenda', 'IsiNdebele', 'SiSwati'] };
const CAMPUS = M.campuses || {};
const PREFIX = [[/^Dip\b/, 'Diploma in'], [/^HCert\b/, 'Higher Certificate in'], [/^BEngTech\b/, 'Bachelor of Engineering Technology in'], [/^BEng\b/, 'Bachelor of Engineering in'],
  [/^BHSci\b/, 'Bachelor of Health Sciences in'], [/^BCom\b/, 'Bachelor of Commerce in'], [/^BA\b/, 'Bachelor of Arts in'], [/^BSc\b/, 'Bachelor of Science in'], [/^BEd\b/, 'Bachelor of Education in']];
function fullName(s) {
  if (s.includes('/')) return s.split('/').pop().trim();
  for (const [re, p] of PREFIX) if (re.test(s)) {
    const m = s.replace(re, '').trim().match(/^\(([^)]*)\)\s*(.*)$/);
    return m ? `${p} ${m[1]}${m[2] ? ' ' + m[2] : ''}` : `${p} ${s.replace(re, '').trim().replace(/^in\s+/, '')}`;
  }
  return s.replace(/^B(?=[A-Z])/, 'Bachelor of ').replace(/Bachelor of ([A-Z])/, (a, c) => a);
}
const type = s => /\(Extended|^Extended\b/.test(s) ? (/^Dip/.test(s) ? 'extended-diploma' : 'extended-degree') : /^(HCert|Higher Certificate)/.test(s) ? 'higher-certificate' : /^Dip/.test(s) ? 'diploma' : 'degree';
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function req(tok) {
  // English with separate Home Language level:  En:5/hl4  (FAL 5, HL 4)   EnHL:4 (Home Language only)
  let m = tok.match(/^En:(\d)\/hl(\d)$/);
  if (m) return { anyOf: ['English'], level: +m[1], homeLanguageLevel: +m[2] };
  m = tok.match(/^EnHL:(\d)$/);
  if (m) return { anyOf: ['English'], level: null, homeLanguageLevel: +m[1] };
  m = tok.match(/^En:(\d+)%\/hl(\d+)$/); // English FAL % / Home Language %, e.g. En:60%/hl50
  if (m) return { anyOf: ['English'], level: null, minMark: +m[1], homeLanguageMinMark: +m[2] };
  m = tok.match(/^(.+):(\d+)%$/); // exact percentage, e.g. Mathematics:65%
  if (m) return { anyOf: [...new Set(m[1].split('|').flatMap(t => ABBR[t.trim()] || [t.trim()]))], level: null, minMark: +m[2] };
  const [subj, lvl] = tok.split(/:(?=\d+$)/); const level = +lvl;
  if (subj.startsWith('*')) return { anyOther: +subj.slice(1), level };
  if (subj === 'Lang') return { otherLanguage: true, level };
  return { anyOf: [...new Set(subj.split('|').flatMap(t => ABBR[t.trim()] || [t.trim()]))], level };
}
// "a | | | b" -> keep empty columns: insert a space between adjacent bars until none remain
const padEmpty = l => { let prev; do { prev = l; l = l.replace(/ \| \|/g, ' |  |'); } while (l !== prev); return l; };
let fac = null; const progs = [];
for (const raw of fs.readFileSync(src, 'utf8').split('\n')) {
  const line = raw.trim(); if (!line || line.startsWith('#')) continue;
  if (line.startsWith('@faculty')) { const [n, c, p, u] = line.slice(9).split('|').map(x => x.trim()); fac = { name: n, campus: c, page: +p.slice(1) || null, url: u || null }; continue; }
  const [short, yrs, close, camp, routes, ...extra] = padEmpty(line).split(' | ').map(x => x.trim());
  const opts = Object.fromEntries(extra.map(e => [e.split('=')[0], e.split('=').slice(1).join('=')]));
  const codes = camp ? camp.split(/\s+/) : [];
  let campuses = codes.map(c => CAMPUS[c] || c);
  if (!(opts.note || '').match(/Only offered|Online presentation/) && !(M.othersOnly || []).includes(fac.name)) campuses = [fac.campus, ...campuses];
  if (!campuses.length) campuses = [fac.campus];
  const [d, m] = close ? close.split('/') : [];
  progs.push({
    id: `${M.id}-${slug(short)}`, name: fullName(short), short, type: opts.type || type(short), faculty: fac.name, years: +yrs,
    closing: close ? `${M.closingYear}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : null,
    campuses: [...new Set(campuses.map(c => (M.campusRename || {})[c] || c.replace(/ Campus$/, '')))],
    routes: routes.split(' ;; ').map(r => { const i = r.indexOf(':'); return { aps: r.slice(0, i).trim() === '-' ? null : +r.slice(0, i), subjects: r.slice(i + 1).split(',').map(t => t.trim()).filter(t => t && t !== 'none').map(req) }; }),
    ...(opts.rec ? { recommended: opts.rec.split(',').map(s => s.trim()) } : {}),
    ...(opts.note ? { note: opts.note } : {}), ...(opts.pass ? { passType: opts.pass } : {}), ...(opts.rule ? { apsRule: opts.rule } : {}), page: opts.page ? +opts.page : fac.page,
    ...(opts.url || fac.url ? { sourceUrl: opts.url || fac.url } : {})
  });
}
// Names that slug to the same id (e.g. the same programme listed for two campuses) get -2, -3 ...
const ids = new Map(); for (const p of progs) { const n = (ids.get(p.id) || 0) + 1; ids.set(p.id, n); if (n > 1) p.id += `-${n}`; }
fs.writeFileSync(out, JSON.stringify({ university: M.id, intake: M.intake, apsRule: M.apsRule, source: M.source, programmes: progs }, null, 2) + '\n');
console.log(progs.length, 'programmes ->', out);
const t = {}; progs.forEach(p => t[p.type] = (t[p.type] || 0) + 1); console.log(t);
