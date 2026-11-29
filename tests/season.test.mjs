import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { seasonBanner } from '../web/js/season.js';

const set = (id, closings, intake = 2027) => ({ uni: { id, shortName: id.toUpperCase() }, data: { intake, programmes: closings.map(closing => ({ closing })) } });
const SETS = [
  set('up', ['2026-05-31', '2026-06-30']),
  set('wits', ['2026-06-30', '2026-09-30']),
  set('uj', ['2026-10-31']),
  set('ump', ['2026-11-30']),
  set('unisa', [null]),                       // no closing date known - never listed
  set('spu', [null], 2026)                    // older prospectus - ignored for dates
];
const CAL = {
  nsfas: { year: 2027, opens: '2026-09-18', closes: '2026-10-31', url: 'https://www.nsfas.org.za' },
  late: [{ university: 'uj', label: 'Late enquiries', opens: null, closes: null, url: 'https://www.uj.ac.za/x' }],
  placementHelp: { label: 'CACH helps.', url: 'https://cach.cas.ac.za' }
};
const text = b => `${b.title} ${b.html}`.replace(/<[^>]+>/g, '');

test('April-May: applications open, soonest closing first, NSFAS not yet open', () => {
  const b = seasonBanner(SETS, CAL, '2026-05-10');
  assert.equal(b.title, '2027 applications are open.');
  assert.match(text(b), /Closing next: UP \(closes 31 May 2026\), WITS \(closes 30 Jun 2026\), UJ/);
  assert.match(text(b), /NSFAS 2027 applications open on 18 Sept? 2026/);
  assert.doesNotMatch(text(b), /UNISA|SPU/);
});

test('October: most closed, lists what is still open, NSFAS deadline shown', () => {
  const b = seasonBanner(SETS, CAL, '2026-10-05');
  assert.equal(b.title, 'Most 2027 applications have closed.');
  assert.match(text(b), /Still open: UJ \(closes 31 Oct 2026\), UMP \(closes 30 Nov 2026\)/);
  assert.match(text(b), /NSFAS 2027 applications are open until 31 Oct 2026/);
});

test('the day before a deadline says "closes tomorrow"', () => {
  assert.match(text(seasonBanner(SETS, CAL, '2026-11-29')), /UMP \(closes tomorrow\)/);
  assert.match(text(seasonBanner(SETS, CAL, '2026-11-30')), /UMP \(closes today\)/);
});

test('December-January: all closed, late options listed, CACH only from January', () => {
  const dec = seasonBanner(SETS, CAL, '2026-12-05');
  assert.equal(dec.title, '2027 applications have closed.');
  assert.match(text(dec), /UJ: Late enquiries - dates not announced yet/);
  assert.doesNotMatch(text(dec), /CACH/);
  assert.match(text(dec), /NSFAS 2027 applications closed on 31 Oct 2026/);
  const jan = seasonBanner(SETS, { ...CAL, late: [{ ...CAL.late[0], opens: '2027-01-19', closes: '2027-01-25' }] }, '2027-01-14');
  assert.match(text(jan), /UJ: Late enquiries, opens 19 Jan 2027, closes 25 Jan 2027/);
  assert.match(text(jan), /CACH helps/);
  const after = seasonBanner(SETS, { ...CAL, late: [{ ...CAL.late[0], opens: '2027-01-19', closes: '2027-01-25' }] }, '2027-02-02');
  assert.doesNotMatch(text(after), /Late enquiries/); // window over - no longer listed
  assert.match(text(after), /late or space-available applications/);
});

test('after the cycle (from April of the intake year) it does not show stale dates', () => {
  const b = seasonBanner(SETS, CAL, '2027-04-10');
  assert.equal(b.title, 'Applications for 2028 are coming up.');
  assert.doesNotMatch(text(b), /closes|NSFAS 2027/);
});

test('works on the real data and calendar', () => {
  const read = f => JSON.parse(fs.readFileSync(new URL(`../web/data/${f}`, import.meta.url)));
  const index = read('programmes/index.json');
  const sets = index.map(e => ({ uni: { id: e.university, shortName: e.university.toUpperCase() }, data: read(`programmes/${e.file}`) }));
  const b = seasonBanner(sets, read('calendar.json'), '2026-11-29');
  assert.equal(b.title, 'Most 2027 applications have closed.');
  assert.match(text(b), /UMP \(closes tomorrow\)/);
});
