import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveLink } from '../web/js/data.js';

const uni = { id: 'x', website: 'https://www.x.ac.za', links: { apply: [{ url: 'https://x.ac.za/apply' }, { url: 'https://x.ac.za/apply2' }] } };

test('resolveLink: no status data uses the first candidate', () => {
  assert.deepEqual(resolveLink(uni, 'apply', null), { url: 'https://x.ac.za/apply', state: 'unchecked' });
});
test('resolveLink: uses the working candidate', () => {
  const s = { results: { 'x.apply': { ok: true, url: 'https://x.ac.za/apply2' } } };
  assert.deepEqual(resolveLink(uni, 'apply', s), { url: 'https://x.ac.za/apply2', state: 'ok' });
});
test('resolveLink: unreachable keeps the link instead of replacing it', () => {
  const s = { results: { 'x.apply': { ok: false, unreachable: true, url: 'https://x.ac.za/apply' } } };
  assert.deepEqual(resolveLink(uni, 'apply', s), { url: 'https://x.ac.za/apply', state: 'uncertain' });
});
test('resolveLink: dead falls back to the homepage', () => {
  const s = { results: { 'x.apply': { ok: false, url: null, status: 404 } } };
  assert.deepEqual(resolveLink(uni, 'apply', s), { url: 'https://www.x.ac.za', state: 'fallback' });
});
