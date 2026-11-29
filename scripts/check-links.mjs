// Link health checker.  node scripts/check-links.mjs [--strict] [--only=ru,cput]
// For each university link type it tries the candidates in order and records the first one that works.
// Result classes:
//   ok           page answered (2xx/3xx)
//   uncertain    site blocks bots (401/403/405/429...) - kept
//   unreachable  network error / timeout / TLS problem / 5xx - could be temporary or bot-blocking, so the
//                site KEEPS using the link instead of replacing it
//   dead         404/410 or domain does not exist - replaced by another candidate or the homepage
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const UA = 'Mozilla/5.0 (compatible; UniPrepLinkChecker/1.0; +https://mohlala08.github.io)';
const UNCERTAIN = new Set([401, 403, 405, 406, 429, 999]);
const HOST_ERRORS = new Set(['ENOTFOUND', 'ERR_TLS_CERT_ALTNAME_INVALID', 'ECONNREFUSED']);
// The server forgot to send its intermediate certificate. Browsers fetch it themselves, so real visitors
// see the page fine - only Node fails. We look the page up anyway so a 404 behind it is still caught.
export const CHAIN_ERRORS = new Set(['UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY']);

/** Status of a URL whose certificate chain is incomplete (follows up to 5 redirects). Never used for anything but reading the status code. */
function statusIgnoringChain(url, timeout, hops = 5) {
  return new Promise(resolve => {
    const req = https.get(url, { rejectUnauthorized: false, timeout, headers: { 'user-agent': UA, accept: 'text/html,application/pdf,*/*' } }, res => {
      res.resume();
      const loc = res.headers.location;
      if (res.statusCode >= 300 && res.statusCode < 400 && loc && hops > 0) {
        const next = new URL(loc, url).toString();
        if (next.startsWith('https:')) return resolve(statusIgnoringChain(next, timeout, hops - 1));
      }
      resolve({ status: res.statusCode, finalUrl: url });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', e => resolve({ status: 0, error: e.code || e.message }));
  });
}

async function attempt(url, opts = {}) {
  const r = await attemptFetch(url, opts);
  if (r.ok || !CHAIN_ERRORS.has(r.error)) return r;
  const s = await statusIgnoringChain(url, opts.timeout ?? 30000);
  if (s.status === 0) return r;
  const base = { status: s.status, finalUrl: s.finalUrl, tlsChain: 'incomplete' };
  if (s.status < 400) return { ok: true, ...base };
  if (UNCERTAIN.has(s.status)) return { ok: true, uncertain: true, ...base };
  return { ok: false, ...base };
}

async function attemptFetch(url, { timeout = 30000, retries = 2 } = {}) {
  let last = { ok: false, status: 0, error: 'unknown' };
  for (let n = 0; n <= retries; n++) {
    for (const method of ['HEAD', 'GET']) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      try {
        const res = await fetch(url, { method, redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': UA, accept: 'text/html,application/pdf,*/*' } });
        clearTimeout(timer);
        res.body?.cancel?.().catch(() => {});
        if (res.status < 400) return { ok: true, status: res.status, finalUrl: res.url };
        if (UNCERTAIN.has(res.status)) {
          if (method === 'GET') return { ok: true, uncertain: true, status: res.status, finalUrl: res.url };
          continue;
        }
        last = { ok: false, status: res.status };
        if (method === 'HEAD') continue;
        break;
      } catch (e) {
        clearTimeout(timer);
        last = { ok: false, status: 0, error: e.name === 'AbortError' ? 'timeout' : (e.cause?.code || e.message) };
      }
    }
  }
  return last;
}

function toggleWww(url) {
  const u = new URL(url);
  u.hostname = u.hostname.startsWith('www.') ? u.hostname.slice(4) : `www.${u.hostname}`;
  return u.toString();
}

/** Checks a URL; if the host is wrong (no DNS / cert mismatch) it also tries the www/non-www variant. */
export async function checkUrl(url, opts = {}) {
  const r = await attempt(url, opts);
  if (!r.ok && HOST_ERRORS.has(r.error)) {
    try {
      const alt = toggleWww(url);
      const r2 = await attempt(alt, { ...opts, retries: 1 });
      if (r2.ok) return { ...r2, usedUrl: alt };
    } catch { /* bad URL */ }
  }
  return { ...r, usedUrl: url };
}

/** Temporary/unknown failure: network error (but not "domain does not exist") or a 5xx response. */
export const isTemporary = r => !r.ok && ((r.status === 0 && r.error !== 'ENOTFOUND') || r.status >= 500);

async function pool(tasks, size = 4) {
  const results = new Array(tasks.length);
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < tasks.length) { const n = i++; results[n] = await tasks[n](); }
  }));
  return results;
}

async function main() {
  const read = f => JSON.parse(fs.readFileSync(path.join(WEB, 'data', f), 'utf8'));
  const universities = read('universities.json');
  const tvet = read('tvet.json');
  const onlyArg = process.argv.find(a => a.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice(7).toLowerCase().split(',') : null;
  const wanted = id => !only || only.includes(id.toLowerCase());
  const results = {};
  const tasks = [];
  const simple = r => ({ ok: r.ok, url: r.usedUrl, status: r.status, ...(r.uncertain ? { uncertain: true } : {}), ...(r.tlsChain ? { tlsChain: r.tlsChain } : {}), ...(isTemporary(r) ? { unreachable: true } : {}), ...(r.error ? { error: r.error } : {}) });

  for (const u of universities.filter(u => wanted(u.id))) {
    for (const kind of ['prospectus', 'apply', 'status']) {
      tasks.push(async () => {
        const key = `${u.id}.${kind}`;
        const tried = [];
        for (const c of u.links[kind]) {
          const r = await checkUrl(c.url);
          const url = r.usedUrl || c.url;
          tried.push({ url, ok: r.ok, status: r.status, ...(r.tlsChain ? { tlsChain: r.tlsChain } : {}), ...(r.error ? { error: r.error } : {}), ...(isTemporary(r) ? { temporary: true } : {}) });
          if (r.ok) { results[key] = { ok: true, url, status: r.status, ...(r.uncertain ? { uncertain: true } : {}), ...(r.tlsChain ? { tlsChain: r.tlsChain } : {}), tried }; return; }
        }
        const temp = tried.find(t => t.temporary);
        results[key] = temp
          ? { ok: false, unreachable: true, url: temp.url, status: temp.status, tried }
          : { ok: false, url: null, status: tried.at(-1)?.status ?? 0, tried };
      });
    }
    tasks.push(async () => { results[`${u.id}.website`] = simple(await checkUrl(u.website)); });
  }
  for (const c of tvet.filter(c => wanted(c.id) || wanted('tvet'))) {
    tasks.push(async () => { results[`tvet.${c.id}`] = simple(await checkUrl(c.website)); });
    if (c.portal) tasks.push(async () => { results[`tvet.${c.id}.portal`] = simple(await checkUrl(c.portal.url)); });
  }

  console.log(`Checking ${tasks.length} link groups (this can take a few minutes)...`);
  await pool(tasks);

  let previous = {};
  if (only) { try { previous = JSON.parse(fs.readFileSync(path.join(WEB, 'data', 'link-status.json'), 'utf8')).results || {}; } catch { /* first run */ } }
  const sorted = Object.fromEntries(Object.entries({ ...previous, ...results }).sort(([a], [b]) => a.localeCompare(b)));
  const all = Object.values(sorted);
  const summary = {
    total: all.length,
    ok: all.filter(r => r.ok && !r.uncertain).length,
    uncertain: all.filter(r => r.ok && r.uncertain).length,
    unreachable: all.filter(r => !r.ok && r.unreachable).length,
    dead: all.filter(r => !r.ok && !r.unreachable).length
  };
  fs.writeFileSync(path.join(WEB, 'data', 'link-status.json'), JSON.stringify({ checkedAt: new Date().toISOString(), summary, results: sorted }, null, 2) + '\n');

  const why = r => `status ${r.status}${r.error ? ', ' + r.error : r.tried?.at(-1)?.error ? ', ' + r.tried.at(-1).error : ''}`;
  const dead = Object.entries(sorted).filter(([, r]) => !r.ok && !r.unreachable);
  const unreachable = Object.entries(sorted).filter(([, r]) => !r.ok && r.unreachable);
  console.log(`\nOK: ${summary.ok}  Bot-blocked: ${summary.uncertain}  Unreachable (temporary/unknown): ${summary.unreachable}  DEAD: ${summary.dead}`);
  if (dead.length) { console.log('\nDEAD (page gone - needs a new link):'); dead.forEach(([k, r]) => console.log(`  ${k}  (${why(r)})`)); }
  if (unreachable.length) { console.log('\nUNREACHABLE (could not connect - site keeps the existing link; retry later):'); unreachable.forEach(([k, r]) => console.log(`  ${k}  (${why(r)})`)); }

  if (process.env.GITHUB_STEP_SUMMARY) {
    const md = ['## Link check', `OK **${summary.ok}** | Bot-blocked **${summary.uncertain}** | Unreachable **${summary.unreachable}** | Dead **${summary.dead}**`, '',
      ...dead.map(([k, r]) => `- DEAD \`${k}\` - ${why(r)}`)].join('\n');
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  }
  if (process.argv.includes('--strict') && summary.dead > 0) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
