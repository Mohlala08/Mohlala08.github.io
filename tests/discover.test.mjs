import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCandidates, scoreLink } from '../scripts/discover-links.mjs';

const html = `
<a href="/study/prospectus-2027">Undergraduate Prospectus</a>
<a href="/postgraduate/prospectus">Postgraduate Prospectus</a>
<a href="https://apply.example.ac.za/login">Apply online</a>
<a href="https://facebook.com/uni">Apply on Facebook</a>
<a href="/about">About us</a>
<a href="mailto:a@b.c">Apply by email</a>`;

test('extractCandidates finds and ranks relevant links, skipping social/postgrad/mailto', () => {
  const p = extractCandidates(html, 'https://www.example.ac.za/', 'prospectus');
  assert.equal(p[0].url, 'https://www.example.ac.za/study/prospectus-2027');
  assert.ok(!p.some(c => /postgraduate/.test(c.url)));
  const a = extractCandidates(html, 'https://www.example.ac.za/', 'apply');
  assert.equal(a[0].url, 'https://apply.example.ac.za/login');
  assert.ok(!a.some(c => /facebook|mailto/.test(c.url)));
});

test('scoreLink penalises unrelated pages', () => {
  assert.equal(scoreLink('apply', '/about About us'), 0);
  assert.ok(scoreLink('status', '/track Check application status') >= 3);
});

import { isPenalized } from '../scripts/discover-links.mjs';

test('fees, status and international pages are never picked as the wrong kind', () => {
  assert.ok(isPenalized('prospectus', 'www.tut.ac.za/prospectus/PART_9_-Student_Fees.pdf'));
  assert.ok(isPenalized('apply', 'statuscheck.vut.ac.za/'));
  assert.ok(isPenalized('apply', 'www.ul.ac.za/admissions/international-students/ Online Applications'));
  assert.ok(!isPenalized('prospectus', 'www.mut.ac.za/wp-content/uploads/2026/05/MUT-First-Year-Prospectus-2026.pdf'));
  assert.ok(!isPenalized('status', 'statuscheck.vut.ac.za/'));
});
