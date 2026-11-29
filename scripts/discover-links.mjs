// Finds replacement links for dead ones by scanning each university homepage.
//   node scripts/discover-links.mjs                 -> report only
//   node scripts/discover-links.mjs --only=ru,uct   -> only these universities
//   node scripts/discover-links.mjs --write         -> append verified candidates to universities.json
// Run `npm run check-links` first: it tells this script which links are dead.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkUrl } from './check-links.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const UA = 'Mozilla/5.0 (compatible; UniPrepLinkChecker/1.0; +https://mohlala08.github.io)';
const SKIP_HOSTS = /(facebook|twitter|x\.com|instagram|youtube|linkedin|whatsapp|tiktok|google|wikipedia)\./i;
const SKIP_TEXT = /postgraduate|honours|masters?\b|phd|vacanc|career|alumni|news|tender|staff|library|international/i;
// Words that mean the link is for something else (e.g. a Fees PDF is not a prospectus, a status page is not an application form)
const PENALTY = { prospectus: /fees?\b|status|login|track|bursar/i, apply: /status|track|fees?\b/i, status: /fees?\b|prospectus/i };

const RULES = {
  prospectus: [[/prospectus/i, 3], [/undergraduate/i, 1], [/programmes?|courses?|qualifications?/i, 0.5]],
  apply: [[/apply|application/i, 2], [/admission/i, 1], [/undergraduate|online/i, 0.5]],
  status: [[/status|track/i, 3], [/check.{0,20}application|my ?application/i, 2], [/login|portal/i, 1]]
};

export function isPenalized(kind, text) { return SKIP_TEXT.test(text) || PENALTY[kind].test(text); }

export function scoreLink(kind, text) {
  if (isPenalized(kind, text)) return 0;
  return RULES[kind].reduce((sum, [re, pts]) => sum + (re.test(text) ? pts : 0), 0);
}

/** Pull anchors out of HTML and score them for a link kind. Returns [{url, text, score}] best first. */
export function extractCandidates(html, baseUrl, kind) {
  const found = new Map();
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url;
    try { url = new URL(m[1].trim(), baseUrl); } catch { continue; }
    if (!/^https?:$/.test(url.protocol) || SKIP_HOSTS.test(url.hostname)) continue;
    url.hash = '';
    const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const score = scoreLink(kind, `${url.hostname}${url.pathname} ${text}`);
    if (score < 2) continue;
    const key = url.toString();
    if (!found.has(key) || found.get(key).score < score) found.set(key, { url: key, text: text.slice(0, 60), score });
  }
  return [...found.values()].sort((a, b) => b.score - a.score || a.url.length - b.url.length);
}

async function fetchHtml(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': UA, accept: 'text/html' } });
    if (!res.ok) return null;
    return { html: await res.text(), finalUrl: res.url };
  } catch { return null; } finally { clearTimeout(t); }
}

async function main() {
  const read = f => JSON.parse(fs.readFileSync(path.join(WEB, 'data', f), 'utf8'));
  const universities = read('universities.json');
  let status;
  try { status = read('link-status.json'); } catch { console.error('Run `npm run check-links` first.'); process.exit(1); }
  const onlyArg = process.argv.find(a => a.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice(7).toLowerCase().split(',') : null;
  const write = process.argv.includes('--write');
  const today = new Date().toISOString().slice(0, 10);
  let added = 0;

  for (const u of universities) {
    if (only && !only.includes(u.id)) continue;
    const dead = ['prospectus', 'apply', 'status'].filter(k => status.results[`${u.id}.${k}`]?.ok === false);
    if (!dead.length) continue;
    console.log(`\n== ${u.shortName} (${u.website}) - dead: ${dead.join(', ')}`);
    const page = await fetchHtml(u.website);
    if (!page) { console.log('   homepage not reachable right now - try again later'); continue; }

    for (const kind of dead) {
      const known = new Set(u.links[kind].map(c => c.url));
      const live = [];
      for (const c of extractCandidates(page.html, page.finalUrl, kind).filter(c => !known.has(c.url)).slice(0, 8)) {
        const r = await checkUrl(c.url, { retries: 0, timeout: 20000 });
        if (r.ok) live.push({ ...c, url: r.usedUrl || c.url, uncertain: !!r.uncertain });
        if (live.length >= 2) break;
      }
      if (!live.length) { console.log(`   ${kind}: nothing found - search manually`); continue; }
      live.forEach(c => console.log(`   ${kind}: ${c.url}   ["${c.text}"${c.uncertain ? ', bot-blocked' : ''}]`));
      if (write) {
        live.forEach(c => u.links[kind].push({ url: c.url, source: `discovered by discover-links.mjs on ${today}` }));
        added += live.length;
      }
    }
  }
  if (write && added) {
    fs.writeFileSync(path.join(WEB, 'data', 'universities.json'), JSON.stringify(universities, null, 2) + '\n');
    console.log(`\nAdded ${added} candidate link(s). Now run: npm run check-links && npm run validate`);
  } else if (!write) console.log('\nReport only. Re-run with --write to add these as candidates (always eyeball them first).');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
