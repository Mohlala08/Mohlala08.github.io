import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { apsFor, evaluateProgramme, checkRoute, matchAll, APS_RULES } from '../web/js/match.js';

const tut = JSON.parse(fs.readFileSync(new URL('../web/data/programmes/tut.json', import.meta.url)));
const prog = short => tut.programmes.find(p => p.short === short);
const learner = marks => Object.entries(marks).map(([subject, mark]) => ({ subject, mark }));

test('TUT APS ignores Life Orientation and level-1 subjects', () => {
  const e = learner({ 'Life Orientation': 90, 'English First Additional Language': 65, Mathematics: 62, 'Physical Sciences': 55, Geography: 50, History: 45, Sepedi: 72, Tourism: 25 });
  // 5+5+4+4+3+6 = 27 ; Tourism (level 1) and LO are not counted
  assert.equal(apsFor('tut', e).total, 27);
});

test('Diploma in Computer Science: maths route (APS 26, Maths level 5)', () => {
  const e = learner({ 'English First Additional Language': 55, Mathematics: 60, 'Physical Sciences': 50, 'Information Technology': 60, Geography: 50, Sepedi: 60 });
  const aps = apsFor('tut', e).total; // 4+5+4+5+4+5 = 27
  assert.equal(evaluateProgramme(prog('Dip (Computer Science)'), e, aps).status, 'eligible');
});

test('Diploma in Computer Science: Maths Literacy needs level 7 AND APS 28', () => {
  const e = learner({ 'English First Additional Language': 55, 'Mathematical Literacy': 82, Geography: 50, History: 50, 'Business Studies': 50, Sepedi: 60 });
  const aps = apsFor('tut', e).total; // 4+7+4+4+4+5 = 28
  assert.equal(evaluateProgramme(prog('Dip (Computer Science)'), e, aps).status, 'eligible');
  const lower = learner({ 'English First Additional Language': 55, 'Mathematical Literacy': 75, Geography: 50, History: 50, 'Business Studies': 50, Sepedi: 60 });
  assert.notEqual(evaluateProgramme(prog('Dip (Computer Science)'), lower, apsFor('tut', lower).total).status, 'eligible');
});

test('a learner who misses the mainstream diploma still sees the Extended diploma', () => {
  const e = learner({ 'English First Additional Language': 45, Mathematics: 52, Geography: 50, History: 50, 'Life Sciences': 45, Sepedi: 55 });
  const aps = apsFor('tut', e).total; // 3+4+4+4+3+4 = 22 -> mainstream needs 26, extended needs 23
  assert.equal(evaluateProgramme(prog('Dip (Computer Science)'), e, aps).status, 'no');
  assert.equal(evaluateProgramme(prog('Dip (Computer Science) (Extended)'), e, aps).status, 'close'); // 1 APS short
});

test('"close" means one subject one level short, with the APS met', () => {
  const e = learner({ 'English First Additional Language': 65, Mathematics: 55, 'Physical Sciences': 65, Geography: 70, History: 70, Sepedi: 70 });
  const r = evaluateProgramme(prog('Dip (Computer Science)'), e, apsFor('tut', e).total);
  assert.equal(r.status, 'close');
  assert.equal(r.result.gaps.length, 1);
  assert.deepEqual([r.result.gaps[0].need, r.result.gaps[0].have], [5, 4]);
});

test('"any N other subjects" cannot reuse subjects already counted', () => {
  const route = { aps: 0, subjects: [{ anyOf: ['English'], level: 4 }, { anyOther: 2, level: 4 }] };
  assert.equal(checkRoute(route, learner({ 'English First Additional Language': 60, History: 60 }), 0).ok, false);
  assert.equal(checkRoute(route, learner({ 'English First Additional Language': 60, History: 60, Geography: 55 }), 0).ok, true);
});

test('matchAll lists eligible programmes before close ones', () => {
  const e = learner({ 'English First Additional Language': 55, Mathematics: 60, 'Physical Sciences': 50, Geography: 50, History: 50, Sepedi: 60 });
  const res = matchAll([{ uni: { id: 'tut' }, data: tut }], e);
  assert.ok(res.length > 10);
  const firstClose = res.findIndex(r => r.status === 'close');
  assert.ok(firstClose === -1 || res.slice(firstClose).every(r => r.status === 'close'));
});

test('every TUT programme is well-formed', () => {
  for (const p of tut.programmes) {
    assert.ok(p.routes.length > 0, p.name);
    for (const r of p.routes) {
      assert.ok(r.aps >= 10 && r.aps <= 45, `${p.name} APS ${r.aps}`);
      for (const s of r.subjects) assert.ok(s.level >= 1 && s.level <= 7, `${p.name} level`);
    }
  }
});

// ---------- wave 2 features ----------
const load = id => JSON.parse(fs.readFileSync(new URL(`../web/data/programmes/${id}.json`, import.meta.url)));
const mut = load('mut'), dut = load('dut');
const byName = (d, n) => d.programmes.find(p => p.name === n);

test('MUT APS uses the 8-point scale (90-100% = 8)', () => {
  const e = learner({ 'English Home Language': 92, Mathematics: 91, Accounting: 70, Geography: 60, History: 55, IsiZulu: 75, 'Life Orientation': 99 });
  assert.equal(apsFor('mut', e).total, 8 + 8 + 6 + 5 + 4 + 6);
  assert.equal(apsFor('standard', e).total, 7 + 7 + 6 + 5 + 4 + 6);
});

test('English Home Language and First Additional Language can need different levels', () => {
  const acc = byName(mut, 'Diploma in Accounting'); // English HL 4 OR FAL 5
  const base = { Accounting: 60, Mathematics: 45, Geography: 55, History: 55, IsiZulu: 70 };
  const hl = learner({ 'English Home Language': 55, ...base });
  const fal = learner({ 'English First Additional Language': 55, ...base });
  assert.equal(evaluateProgramme(acc, hl, apsFor('mut', hl).total).status, 'eligible');
  assert.notEqual(evaluateProgramme(acc, fal, apsFor('mut', fal).total).status, 'eligible');
});

test('degrees need a Bachelor pass (4 subjects at level 4+)', () => {
  const bict = byName(dut, 'Bachelor of Information and Communication Technology');
  const weak = learner({ 'English First Additional Language': 55, Mathematics: 55, Geography: 45, History: 45, Sepedi: 45, Tourism: 45 });
  const r = evaluateProgramme(bict, weak, apsFor('standard', weak).total);
  assert.equal(r.status, 'no');
  assert.ok(r.result.gaps.some(g => g.req.passType === 'bachelor'));
});

test('access / bridging courses with no stated APS still match on subjects', () => {
  const access = byName(mut, 'Civil Engineering Access Course');
  const e = learner({ 'English First Additional Language': 45, Mathematics: 42, 'Physical Sciences': 41, Geography: 40, History: 35, IsiZulu: 50 });
  assert.equal(evaluateProgramme(access, e, apsFor('mut', e).total).status, 'eligible');
});

test('every programme file is well-formed', () => {
  for (const { file } of JSON.parse(fs.readFileSync(new URL('../web/data/programmes/index.json', import.meta.url)))) {
    const d = load(file.replace('.json', ''));
    for (const p of d.programmes) for (const r of p.routes) {
      assert.ok(r.aps === null || (r.aps >= 10 && r.aps <= (/average|uct|nmu/.test(p.apsRule || d.apsRule) ? 800 : 60)), `${d.university} ${p.name} APS ${r.aps}`);
      for (const s of r.subjects) assert.ok(s.level === null || (s.level >= 1 && s.level <= 7), `${p.name} level`);
    }
  }
});

// ---------- wave 3 scoring rules (checked against each university's published examples) ----------
test('UFS AP: 8-point scale plus 1 for Life Orientation at 60%+ (UFS worked example = 30)', () => {
  const e = learner({ 'English First Additional Language': 65, Mathematics: 62, 'Physical Sciences': 61, 'Life Sciences': 64, Geography: 60, History: 55, 'Life Orientation': 70 });
  assert.equal(apsFor('ufs', e).total, 5 * 5 + 4 + 1);
});

test('Wits APS: best 7 incl. Life Orientation, +2 for English/Maths at 60%+', () => {
  const e = learner({ 'English Home Language': 75, Mathematics: 80, 'Physical Sciences': 70, 'Life Sciences': 65, Geography: 60, Sepedi: 70, 'Life Orientation': 85 });
  assert.equal(apsFor('wits', e).total, (6 + 2) + (7 + 2) + 6 + 5 + 5 + 6 + 3);
});

test('UCT APS: English + best 5 others as percentages; Science FPS doubles Maths and Physical Sciences', () => {
  const e = learner({ 'English First Additional Language': 70, Mathematics: 80, 'Physical Sciences': 75, 'Life Sciences': 65, Geography: 60, History: 35, 'Life Orientation': 90 });
  assert.equal(apsFor('uct', e).total, 70 + 80 + 75 + 65 + 60 + 0);
  assert.equal(apsFor('uct-science', e).total, 70 + 160 + 150 + 65 + 60 + 0);
});

test('Univen APS: mark / 10 for the best 7 subjects at 40%+', () => {
  const e = learner({ 'English First Additional Language': 67, Mathematics: 55, Tshivenda: 80, Geography: 39, 'Life Orientation': 90 });
  assert.equal(apsFor('univen', e).total, 6.7 + 5.5 + 8);
});

test('Stellenbosch uses the NSC average and exact percentage requirements', () => {
  const su = load('su');
  const cs = su.programmes.find(p => p.name === 'Bachelor of Science in Computer Science');
  const e = learner({ 'English Home Language': 72, Afrikaans: 65, Mathematics: 74, 'Physical Sciences': 68, 'Life Sciences': 70, Geography: 66 });
  assert.equal(apsFor('average', e).total, 69.2);
  assert.equal(evaluateProgramme(cs, e, 69.2).status, 'eligible');
  const lowMaths = learner({ 'English Home Language': 72, Afrikaans: 65, Mathematics: 66, 'Physical Sciences': 68, 'Life Sciences': 70, Geography: 66 });
  assert.equal(evaluateProgramme(cs, lowMaths, apsFor('average', lowMaths).total).status, 'close'); // Maths 66% vs 70%: within 5 points
});

test('NMU Applicant Score: sum of 6 percentages excluding Life Orientation (out of 600)', () => {
  const e = learner({ 'English First Additional Language': 65, IsiXhosa: 78, Mathematics: 60, 'Life Sciences': 70, 'Physical Sciences': 55, Geography: 62, 'Life Orientation': 90, History: 40 });
  assert.equal(apsFor('nmu', e).total, 65 + 78 + 60 + 70 + 55 + 62);
});

test('Rhodes APS: percentage / 10 for 6 subjects excluding Life Orientation (Rhodes worked example = 43.3)', () => {
  const e = learner({ 'English Home Language': 78, IsiXhosa: 74, Mathematics: 65, 'Life Sciences': 75, Accounting: 72, 'Life Orientation': 68, History: 69 });
  assert.equal(apsFor('ru', e).total, 43.3);
});

test('UMP APS: best 6 plus half of Life Orientation', () => {
  const e = learner({ 'English First Additional Language': 55, Mathematics: 62, 'Life Sciences': 70, Geography: 50, History: 45, Sepedi: 65, 'Life Orientation': 75 });
  assert.equal(apsFor('ump', e).total, 4 + 5 + 6 + 4 + 3 + 5 + 3);
});

test('every programme in every file has a known scoring rule', () => {
  const RULES = Object.keys(APS_RULES);
  for (const { file } of JSON.parse(fs.readFileSync(new URL('../web/data/programmes/index.json', import.meta.url)))) {
    const d = load(file.replace('.json', ''));
    for (const p of d.programmes) assert.ok(RULES.includes(p.apsRule || d.apsRule), `${d.university} ${p.name}`);
  }
});

test('UNISA: percentage requirements with Maths or Maths Literacy routes', () => {
  const unisa = load('unisa');
  const dip = byName(unisa, 'Diploma in Accounting Sciences');
  const e = learner({ 'English First Additional Language': 55, 'Mathematical Literacy': 52, History: 50, Geography: 48, IsiZulu: 60, 'Business Studies': 45 });
  assert.equal(evaluateProgramme(dip, e, apsFor('standard', e).total).status, 'eligible');
  const bcom = byName(unisa, 'Bachelor of Commerce');
  assert.notEqual(evaluateProgramme(bcom, e, apsFor('standard', e).total).status, 'eligible');
});

test('UFH APS: all 7 subjects including Life Orientation (UFH minimum example = 26)', () => {
  const e = learner({ 'English First Additional Language': 55, IsiXhosa: 55, History: 52, Geography: 50, 'Business Studies': 51, Tourism: 35, 'Life Orientation': 58 });
  assert.equal(apsFor('ufh', e).total, 26);
  const ba = byName(load('ufh'), 'Bachelor of Arts (Extended Curriculum Programme)');
  assert.equal(evaluateProgramme(ba, e, 26).status, 'eligible');
});

test('SMU APS: 7 subjects incl. Life Orientation (BPharm table = 32)', () => {
  const e = learner({ Mathematics: 62, 'Physical Sciences': 60, 'Life Sciences': 65, 'English Home Language': 61, Accounting: 55, Economics: 52, 'Life Orientation': 58 });
  assert.equal(apsFor('smu', e).total, 32);
  assert.equal(evaluateProgramme(byName(load('smu'), 'Bachelor of Pharmacy (BPharm)'), e, 32).status, 'eligible');
});

test('UWC points: English/Maths 1-15, LO 1-3, another language + 3 best others 1-8; Maths Literacy scored as an other subject', () => {
  const e = learner({ 'English First Additional Language': 65, Mathematics: 72, 'Life Orientation': 75, IsiXhosa: 70, 'Life Sciences': 60, 'Physical Sciences': 55, Geography: 48, History: 30 });
  // English 9 + Maths 11 + LO 2 + IsiXhosa 6 + 5 + 4 + 3 = 40 (History is the 4th other subject and is not counted)
  assert.equal(apsFor('uwc', e).total, 40);
  assert.equal(evaluateProgramme(byName(load('uwc'), 'Bachelor of Dental Surgery (BDS)'), e, 40).status, 'eligible');
  const ml = learner({ 'English Home Language': 95, 'Mathematical Literacy': 85, 'Life Orientation': 85, Afrikaans: 80, History: 70, Geography: 60, Tourism: 50 });
  // English 15 + LO 3 + Afrikaans 7 + Maths Lit 7 + 6 + 5 + 4 = 47
  assert.equal(apsFor('uwc', ml).total, 47);
});

test('UJ: Maths or Maths Literacy routes with different APS', () => {
  const dip = byName(load('uj'), 'Diploma in Logistics');
  const e = learner({ 'English First Additional Language': 55, 'Mathematical Literacy': 62, History: 55, Geography: 50, Sepedi: 60, 'Business Studies': 50 });
  // APS 4+5+4+4+5+4 = 26 -> meets the Maths Literacy route (26 with ML 5)
  assert.equal(evaluateProgramme(dip, e, apsFor('standard', e).total).status, 'eligible');
  assert.notEqual(evaluateProgramme(byName(load('uj'), 'Bachelor of Accounting (CA)'), e, 26).status, 'eligible');
});
