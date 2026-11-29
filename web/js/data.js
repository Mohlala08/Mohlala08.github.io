import { CONFIG } from './config.js';

const cache = new Map();
const wait = ms => new Promise(r => setTimeout(r, ms));

// Each deploy stamps CONFIG.build (scripts/build-site.mjs), so phones never mix old and new data files.
const versioned = path => (CONFIG.build && CONFIG.build !== 'dev' ? `${path}?v=${CONFIG.build}` : path);

async function fetchJSON(path, tries = 2) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(versioned(path));
      if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
      return await r.json();
    } catch (err) {
      if (i >= tries) throw err;
      await wait(1500); // weak mobile signal: try once more before giving up
    }
  }
}

export function loadJSON(path, { optional = false } = {}) {
  if (!cache.has(path)) {
    const p = fetchJSON(path).catch(err => {
      cache.delete(path); // allow a later retry
      if (optional) return null;
      throw err;
    });
    cache.set(path, p);
  }
  return cache.get(path);
}

/**
 * Pick the best link for a university.
 * - status = data/link-status.json written weekly by scripts/check-links.mjs
 * - If the checker found a working candidate, use it.
 * - If a candidate was merely unreachable, keep using it.
 * - If every candidate is dead (404/410), fall back to the university's homepage.
 * - If there is no check result yet, use the first candidate.
 */
export function resolveLink(uni, kind, status) {
  const candidates = uni.links[kind] || [];
  const res = status?.results?.[`${uni.id}.${kind}`];
  if (!res) return { url: candidates[0]?.url || uni.website, state: 'unchecked' };
  if (res.ok) return { url: res.url, state: res.uncertain ? 'uncertain' : 'ok' };
  // Could not connect (timeout/TLS/5xx): may be temporary or bot-blocking, so keep the link instead of replacing it.
  if (res.unreachable && res.url) return { url: res.url, state: 'uncertain' };
  return { url: uni.website, state: 'fallback' };
}
