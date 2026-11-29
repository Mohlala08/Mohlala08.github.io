// Finds each TVET college's Coltech student portal (college.coltech.co.za) - used for applying AND checking status.
//   node scripts/discover-coltech.mjs            report only (reads each college website for a Coltech link)
//   node scripts/discover-coltech.mjs --guess    also try guessed subdomains (skipped automatically if the DNS is wildcard)
//   node scripts/discover-coltech.mjs --write    save found portals into web/data/tvet.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkUrl } from './check-links.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const UA = 'Mozilla/5.0 (compatible; UniPrepLinkChecker/1.0; +https://mohlala08.github.io)';
const VENDOR_HOSTS = new Set(['coltech.co.za', 'www.coltech.co.za']);

/** Hostnames ending in coltech.co.za found anywhere in the HTML (vendor homepage excluded). */
export function extractColtechHosts(html) {
  const hosts = new Set();
  for (const m of html.matchAll(/https?:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.coltech\.co\.za)/gi)) {
    const h = m[1].toLowerCase();
    if (!VENDOR_HOSTS.has(h)) hosts.add(h);
  }
  return [...hosts];
}

/** Likely subdomain names for a college: joined name, initials+c (scc), initials. */
export function guessSlugs(name) {
  const words = name.toLowerCase().replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean);
  const core = words.slice(0, words.findIndex(w => w === 'tvet') === -1 ? words.length : words.indexOf('tvet'));
  const joined = core.join('');
  const initials = core.map(w => w[0]).join('');
  return [...new Set([joined, core[0], `${initials}c`, initials].filter(s => s && s.length > 1))];
}

/** Prefer the host whose first label matches the college name. */
export function pickHost(hosts, name) {
  const slugs = guessSlugs(name);
  return hosts.find(h => slugs.includes(h.split('.')[0])) || hosts[0] || null;
}

async function fetchHtml(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': UA, accept: 'text/html' } });
    return res.ok ? await res.text() : null;
  } catch { return null; } finally { clearTimeout(t); }
}

async function main() {
  const file = path.join(WEB, 'data', 'tvet.json');
  const tvet = JSON.parse(fs.readFileSync(file, 'utf8'));
  let status = {};
  try { status = JSON.parse(fs.readFileSync(path.join(WEB, 'data', 'link-status.json'), 'utf8')).results || {}; } catch { /* optional */ }
  const guess = process.argv.includes('--guess');
  const write = process.argv.includes('--write');

  let wildcard = false;
  if (guess) {
    const r = await checkUrl('https://uniprep-nonexistent-test-xyz.coltech.co.za/', { retries: 0, timeout: 15000 });
    wildcard = r.ok;
    if (wildcard) console.log('NOTE: coltech.co.za answers for ANY subdomain, so guesses cannot be verified. Guessing is skipped.\n');
  }

  let found = 0;
  const queue = [...tvet];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const c = queue.shift();
      const base = status[`tvet.${c.id}`]?.url || c.website;
      const html = await fetchHtml(base);
      let url = null, how = null;
      const host = html ? pickHost(extractColtechHosts(html), c.name) : null;
      if (host) { url = `https://${host}/`; how = 'found on college website'; }
      else if (guess && !wildcard) {
        for (const slug of guessSlugs(c.name)) {
          const r = await checkUrl(`https://${slug}.coltech.co.za/`, { retries: 0, timeout: 15000 });
          if (r.ok) { url = `https://${slug}.coltech.co.za/`; how = 'guessed subdomain - verify manually'; break; }
        }
      }
      if (!url) { console.log(`-  ${c.name}: ${html ? 'no Coltech link on homepage' : 'website not reachable'}${c.portal ? ` (keeping ${c.portal.url})` : ''}`); continue; }
      const same = c.portal?.url === url;
      console.log(`${same ? '=' : '+'}  ${c.name}: ${url}  [${how}]${same ? ' (already set)' : ''}`);
      if (write && !same) { c.portal = { type: 'coltech', url, source: `${how} on ${new Date().toISOString().slice(0, 10)}` }; found++; }
    }
  }));

  if (write && found) { fs.writeFileSync(file, JSON.stringify(tvet, null, 2) + '\n'); console.log(`\nSaved ${found} portal(s). Run: npm run check-links && npm run validate`); }
  else if (!write) console.log('\nReport only. Add --write to save, --guess to try guessed subdomains.');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
