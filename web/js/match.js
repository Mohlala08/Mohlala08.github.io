// Programme matching - pure logic (no DOM), unit-tested in tests/match.test.mjs.
//
// Data: web/data/programmes/<university>.json (see docs/DATA-GUIDE.md).
// A programme has one or more ROUTES. Each route is a complete set of rules: a minimum APS plus
// subject requirements. Universities often have different routes, e.g. TUT Diploma in Computer Science:
//   APS 26 with English 4 + Mathematics/Technical Mathematics 5   OR   APS 28 with English 4 + Maths Literacy 7.
// A learner qualifies if ANY route is fully met.
import { apsPoints, LIFE_ORIENTATION } from './aps.js';

// The marks form offers English Home Language / First Additional Language; requirements just say "English".
export const ENGLISH_HL = 'English Home Language';
export const ENGLISH_FAL = 'English First Additional Language';
/** Normalises learner entries: both English variants count as "English" and remember which one it is. */
export function normalise(entries) {
  return entries.map(e => (e.subject === ENGLISH_HL || e.subject === ENGLISH_FAL)
    ? { ...e, subject: 'English', englishType: e.subject === ENGLISH_HL ? 'hl' : 'fal' } : e);
}

export const LANGUAGES = ['English', 'Afrikaans', 'IsiZulu', 'IsiXhosa', 'Sepedi', 'Setswana', 'Sesotho', 'Xitsonga', 'Tshivenda', 'IsiNdebele', 'SiSwati'];

/** How each university calculates APS. Only rules confirmed from the university's own prospectus belong here. */
export const APS_RULES = {
  standard: {
    label: 'Best 6 subjects, excluding Life Orientation',
    scale: 7,
    calc: entries => bestSix(entries.filter(e => e.subject !== LIFE_ORIENTATION))
  },
  tut: {
    label: 'Best 6 subjects, excluding Life Orientation and any subject at level 1 (below 30%)',
    calc: entries => bestSix(entries.filter(e => e.subject !== LIFE_ORIENTATION && apsPoints(e.mark) > 1))
  },
  mut: {
    label: 'Best 6 subjects, excluding Life Orientation; 90-100% earns 8 points',
    calc: entries => bestSix(entries.filter(e => e.subject !== LIFE_ORIENTATION), eightPoint)
  },
  average: {
    label: 'Average % of your best 6 subjects, excluding Life Orientation (the "NSC aggregate")',
    unit: '%', name: 'average',
    calc: entries => {
      const counted = entries.filter(e => e.subject !== LIFE_ORIENTATION).map(e => ({ ...e, points: e.mark }))
        .sort((a, b) => b.mark - a.mark).slice(0, 6);
      return { total: counted.length ? Math.round(counted.reduce((s, e) => s + e.mark, 0) / counted.length * 10) / 10 : 0, counted };
    }
  },
  ufs: {
    name: 'AP',
    label: '6 academic subjects (90%+ = 8 points, below 30% = 0) + 1 point for Life Orientation at 60%+',
    calc: entries => {
      const r = bestSix(entries.filter(e => e.subject !== LIFE_ORIENTATION), m => (m < 30 ? 0 : eightPoint(m)));
      const lo = entries.find(e => e.subject === LIFE_ORIENTATION);
      return lo && lo.mark >= 60 ? { total: r.total + 1, counted: [...r.counted, { ...lo, points: 1 }] } : r;
    }
  },
  uct: {
    name: 'FPS',
    label: 'English + your 5 best other subjects as percentages (out of 600), excluding Life Orientation; below 40% scores 0',
    closeMargin: 30,
    calc: entries => uctScore(entries, () => 1)
  },
  'uct-science': {
    name: 'Science FPS',
    label: 'UCT Science FPS: as UCT, but Mathematics and Physical Sciences count double (out of 800)',
    closeMargin: 40,
    calc: entries => uctScore(entries, s => (s === 'Mathematics' || s === 'Physical Sciences' ? 2 : 1))
  },
  wits: {
    label: 'Best 7 subjects including Life Orientation: 90%+ = 8 ... 40-49% = 3, below 40% = 0; English and Mathematics get +2 at 60%+; Life Orientation scores 1-4',
    calc: entries => {
      const pts = e => {
        if (e.subject === LIFE_ORIENTATION) return e.mark >= 90 ? 4 : e.mark >= 80 ? 3 : e.mark >= 70 ? 2 : e.mark >= 60 ? 1 : 0;
        const base = e.mark >= 90 ? 8 : e.mark < 40 ? 0 : apsPoints(e.mark);
        return base + ((e.subject === 'English' || e.subject === 'Mathematics') && e.mark >= 60 ? 2 : 0);
      };
      const counted = entries.map(e => ({ ...e, points: pts(e) })).sort((a, b) => b.points - a.points).slice(0, 7);
      return { total: counted.reduce((s, e) => s + e.points, 0), counted };
    }
  },
  nmu: {
    name: 'AS',
    label: 'NMU Applicant Score: add the percentages of 6 subjects (out of 600), excluding Life Orientation - must include your two languages and your maths subject',
    closeMargin: 30,
    calc: entries => {
      const counted = entries.filter(e => e.subject !== LIFE_ORIENTATION).map(e => ({ ...e, points: e.mark }))
        .sort((a, b) => b.mark - a.mark).slice(0, 6);
      return { total: counted.reduce((s, e) => s + e.mark, 0), counted };
    }
  },
  ru: {
    label: 'Rhodes: your mark ÷ 10 for each of 6 subjects, excluding Life Orientation (Life Orientation must still be 50%+)',
    calc: entries => {
      const counted = entries.filter(e => e.subject !== LIFE_ORIENTATION)
        .map(e => ({ ...e, points: Math.round(e.mark) / 10 })).sort((a, b) => b.points - a.points).slice(0, 6);
      return { total: Math.round(counted.reduce((s, e) => s + e.points, 0) * 10) / 10, counted };
    }
  },
  ump: {
    label: 'UMP: 7 subjects including Life Orientation, but Life Orientation\'s points are halved',
    calc: entries => {
      const r = bestSix(entries.filter(e => e.subject !== LIFE_ORIENTATION));
      const lo = entries.find(e => e.subject === LIFE_ORIENTATION);
      return lo ? { total: r.total + apsPoints(lo.mark) / 2, counted: [...r.counted, { ...lo, points: apsPoints(lo.mark) / 2 }] } : r;
    }
  },
  ufh: {
    label: 'UFH: 7 subjects including Life Orientation (English + 6 others), 1-7 points each',
    calc: entries => sevenWithLO(entries)
  },
  smu: {
    label: 'SMU: 7 subjects including Life Orientation, 1-7 points each',
    calc: entries => sevenWithLO(entries)
  },
  uwc: {
    label: 'UWC points: English and Mathematics 1-15, Life Orientation 1-3, another language and your 3 best other subjects 1-8 (Maths Literacy counts as an "other" subject, 1-8)',
    calc: entries => uwcPoints(entries)
  },
  univen: {
    label: 'Your mark ÷ 10 for each of your best 7 subjects (40%+), excluding Life Orientation - e.g. 67% = 6.7',
    calc: entries => {
      const counted = entries.filter(e => e.subject !== LIFE_ORIENTATION)
        .map(e => ({ ...e, points: tenths(e.mark) })).sort((a, b) => b.points - a.points).slice(0, 7);
      return { total: Math.round(counted.reduce((s, e) => s + e.points, 0) * 10) / 10, counted };
    }
  }
};
function uctScore(entries, weight) {
  const pts = e => (e.mark >= 40 ? e.mark * weight(e.subject) : 0);
  const list = entries.filter(e => e.subject !== LIFE_ORIENTATION).map(e => ({ ...e, points: pts(e) }));
  const english = list.filter(e => e.subject === 'English').sort((a, b) => b.points - a.points)[0];
  const others = list.filter(e => e !== english).sort((a, b) => b.points - a.points).slice(0, 5);
  const counted = english ? [english, ...others] : others.slice(0, 6);
  return { total: counted.reduce((s, e) => s + e.points, 0), counted };
}
const tenths = mark => (mark >= 40 ? Math.round(mark) / 10 : 0);
const eightPoint = mark => (mark >= 90 ? 8 : apsPoints(mark));

/** Best 6 subjects plus Life Orientation, all on the normal 1-7 scale (UFH, SMU). */
function sevenWithLO(entries) {
  const lo = entries.filter(e => e.subject === LIFE_ORIENTATION).slice(0, 1).map(e => ({ ...e, points: apsPoints(e.mark) }));
  const r = bestSix(entries.filter(e => e.subject !== LIFE_ORIENTATION));
  return { total: r.total + lo.reduce((s, e) => s + e.points, 0), counted: [...r.counted, ...lo] };
}

/** UWC level: 90%+ = 8, 80-89% = 7 ... 20-29% = 1, below 20% = 0 (UWC SEMU Admissions Criteria 2027). */
const uwcLevel = mark => (mark >= 90 ? 8 : mark >= 20 ? Math.floor(mark / 10) - 1 : 0);
/** UWC: English + another language + Mathematics (or Maths Literacy) + Life Orientation + 3 best other subjects. */
function uwcPoints(entries) {
  const lvl = e => uwcLevel(e.mark);
  const best = list => list.sort((a, b) => b.mark - a.mark)[0];
  const counted = [];
  const english = best(entries.filter(e => e.subject === 'English'));
  if (english) counted.push({ ...english, points: lvl(english) ? 2 * lvl(english) - 1 : 0 });
  const maths = best(entries.filter(e => e.subject === 'Mathematics'));
  if (maths) counted.push({ ...maths, points: lvl(maths) ? 2 * lvl(maths) - 1 : 0 });
  const lo = entries.find(e => e.subject === LIFE_ORIENTATION);
  if (lo) counted.push({ ...lo, points: lvl(lo) >= 7 ? 3 : lvl(lo) >= 4 ? 2 : lvl(lo) >= 1 ? 1 : 0 });
  const rest = entries.filter(e => !counted.some(c => c.subject === e.subject) && e.subject !== LIFE_ORIENTATION);
  const lang = best(rest.filter(e => LANGUAGES.includes(e.subject)));
  const others = rest.filter(e => e !== lang).sort((a, b) => b.mark - a.mark).slice(0, (lang ? 3 : 4) + (maths ? 0 : 1));
  for (const e of [lang, ...others].filter(Boolean)) counted.push({ ...e, points: lvl(e) });
  return { total: counted.reduce((s, e) => s + e.points, 0), counted };
}

function bestSix(list, points = apsPoints) {
  const counted = list.map(e => ({ ...e, points: points(e.mark) }))
    .sort((a, b) => b.points - a.points || b.mark - a.mark).slice(0, 6);
  return { total: counted.reduce((s, e) => s + e.points, 0), counted };
}

export function apsFor(rule, entries) {
  return (APS_RULES[rule] || APS_RULES.standard).calc(normalise(entries));
}

export const levelOf = mark => apsPoints(mark);
/** Lowest mark that reaches an NSC level (level 4 = 50%). */
export const minMarkFor = level => [0, 0, 30, 40, 50, 60, 70, 80][level] ?? 0;

/** Human label for a requirement, e.g. "Mathematics or Technical Mathematics". */
export function reqLabel(req) {
  if (req.anyOther) return `${req.anyOther} other subject${req.anyOther > 1 ? 's' : ''}`;
  if (req.otherLanguage) return 'Another language (not English)';
  if (req.passType) return req.passType === 'bachelor' ? "NSC Bachelor's pass (4 subjects at level 4+)" : 'NSC Diploma pass (4 subjects at level 3+)';
  if (req.anyOf.length === 1 && req.anyOf[0] === 'English' && req.homeLanguageLevel) {
    return req.level ? 'English' : 'English Home Language';
  }
  return req.anyOf.join(' or ');
}

/**
 * Checks one route. Returns { ok, apsShort, gaps:[{req, need, have, subject}] }.
 * `have` is the learner's best level for that requirement (0 = subject not taken).
 */
export function checkRoute(route, entries, aps) {
  entries = normalise(entries);
  const marks = new Map(entries.map(e => [e.subject, e.mark]));
  const englishType = entries.find(e => e.subject === 'English')?.englishType || 'fal';
  const used = new Set();
  const gaps = [];
  const met = [];
  // Named subjects first, then "another language", then "any N other subjects" (they must not reuse a subject).
  const order = [...route.subjects].sort((a, b) => rank(a) - rank(b));
  for (const req of order) {
    if (req.passType) {
      const need = req.passType === 'bachelor' ? 4 : 3;
      const count = entries.filter(e => e.subject !== LIFE_ORIENTATION && levelOf(e.mark) >= need).length;
      if (count >= 4) met.push({ req }); else gaps.push({ req, need: 4, have: count, isCount: true });
      continue;
    }
    if (req.anyOther) {
      const spare = entries.filter(e => e.subject !== LIFE_ORIENTATION && !used.has(e.subject))
        .map(e => levelOf(e.mark)).sort((a, b) => b - a).slice(0, req.anyOther);
      const enough = spare.filter(l => l >= req.level).length;
      if (enough >= req.anyOther) met.push({ req });
      else gaps.push({ req, need: req.level, have: spare[req.anyOther - 1] ?? 0, missingCount: req.anyOther - enough });
      continue;
    }
    const options = req.otherLanguage ? LANGUAGES.filter(l => l !== 'English') : req.anyOf;
    // English can need a different level for Home Language vs First Additional Language (level null = not accepted)
    const englishOnly = options.length === 1 && options[0] === 'English' && (req.homeLanguageLevel !== undefined || req.homeLanguageMinMark !== undefined);
    const needLevel = englishOnly ? (englishType === 'hl' ? req.homeLanguageLevel : req.level) : req.level;
    if (req.minMark != null) { // requirement written as an exact percentage, e.g. Mathematics 65%
      const bestPct = options.filter(s => marks.has(s) && !used.has(s)).map(s => ({ subject: s, mark: marks.get(s) }))
        .sort((a, b) => b.mark - a.mark)[0];
      if (bestPct) used.add(bestPct.subject);
      const label = englishOnly ? (englishType === 'hl' ? ENGLISH_HL : ENGLISH_FAL) : bestPct?.subject;
      const needPct = englishOnly && englishType === 'hl' && req.homeLanguageMinMark != null ? req.homeLanguageMinMark : req.minMark;
      if (bestPct && bestPct.mark >= needPct) met.push({ req, subject: label, have: bestPct.mark, need: needPct, pct: true });
      else gaps.push({ req, need: needPct, have: bestPct?.mark ?? 0, subject: label, pct: true });
      continue;
    }
    const best = options.filter(s => marks.has(s) && !used.has(s))
      .map(s => ({ subject: s, level: levelOf(marks.get(s)) }))
      .sort((a, b) => b.level - a.level)[0];
    if (best) used.add(best.subject);
    const label = englishOnly ? (englishType === 'hl' ? ENGLISH_HL : ENGLISH_FAL) : best?.subject;
    if (needLevel == null) {
      gaps.push({ req, need: req.homeLanguageLevel, have: 0, subject: label, note: 'Only English Home Language is accepted' });
    } else if (best && best.level >= needLevel) met.push({ req, subject: label, have: best.level, need: needLevel });
    else gaps.push({ req, need: needLevel, have: best?.level ?? 0, subject: label });
  }
  const apsShort = route.aps == null ? 0 : Math.max(0, Math.round((route.aps - aps) * 10) / 10);
  return { ok: gaps.length === 0 && apsShort === 0, apsShort, gaps, met };
}
const rank = r => (r.passType ? 3 : r.anyOther ? 2 : r.otherLanguage ? 1 : 0);

/**
 * Status of a programme for a learner:
 *  - 'eligible': at least one route fully met
 *  - 'close':    nearly there - APS short by up to 2 and/or ONE subject short by ONE level (subject must be taken)
 *  - 'no'
 * Returns { status, route, result } where route is the best route to show.
 */
export function evaluateProgramme(programme, entries, aps, closeMargin = 2) {
  let best = null;
  for (const route of withPassType(programme)) {
    const result = checkRoute(route, entries, aps);
    const score = result.ok ? -1 : distance(result);
    if (!best || score < best.score) best = { route, result, score };
  }
  const { result } = best;
  let status = 'no';
  if (result.ok) status = 'eligible';
  else if (isClose(result, closeMargin)) status = 'close';
  return { status, route: best.route, result };
}

function distance(r) {
  return r.apsShort + r.gaps.reduce((s, g) => s + (g.have === 0 && !g.req.anyOther ? 10 : (g.pct ? (g.need - g.have) / 10 : g.need - g.have) * (g.missingCount || 1)), 0);
}
function isClose(r, margin = 2) {
  if (r.apsShort > margin) return false;
  if (r.gaps.length > 1) return false;
  const g = r.gaps[0];
  if (g?.isCount) return false; // missing the NSC pass type is not "close"
  if (g?.pct) return g.have > 0 && g.need - g.have <= 5; // within 5 percentage points
  return !g || (g.have > 0 && g.need - g.have === 1 && (g.missingCount || 1) === 1);
}

/** National minimum: degrees need a Bachelor's pass, diplomas a Diploma pass (added to every route). */
export function withPassType(programme) {
  const passType = programme.passType || (/degree/.test(programme.type) ? 'bachelor' : /diploma/.test(programme.type) ? 'diploma' : null);
  if (!passType) return programme.routes;
  return programme.routes.map(r => ({ ...r, subjects: [...r.subjects, { passType }] }));
}

/** Evaluates every programme of every loaded university. sets: [{ uni, data }] */
export function matchAll(sets, entries) {
  const out = [];
  // Newest intake on the site; a university still on an older prospectus (e.g. 2026 while others are 2027) is flagged.
  const latest = Math.max(0, ...sets.map(s => s.data.intake || 0));
  for (const { uni, data } of sets) {
    const cache = {};
    for (const p of data.programmes) {
      const rule = p.apsRule || data.apsRule; // a programme can override its university's rule (e.g. UCT Science)
      const total = cache[rule] ??= apsFor(rule, normalise(entries)).total;
      const ev = evaluateProgramme(p, entries, total, APS_RULES[rule]?.closeMargin ?? (rule === 'average' ? 2 : 2));
      if (ev.status !== 'no') out.push({ uni, programme: p, aps: total, rule, source: data.source, olderIntake: data.intake < latest ? data.intake : null, ...ev });
    }
  }
  const typeOrder = { degree: 0, 'extended-degree': 1, diploma: 2, 'extended-diploma': 3, 'higher-certificate': 4, 'access-programme': 5 };
  return out.sort((a, b) => (a.status === b.status ? 0 : a.status === 'eligible' ? -1 : 1)
    || typeOrder[a.programme.type] - typeOrder[b.programme.type] || a.programme.name.localeCompare(b.programme.name));
}

export const TYPE_LABELS = {
  degree: 'Degree', 'extended-degree': 'Extended degree', diploma: 'Diploma',
  'extended-diploma': 'Extended diploma', 'higher-certificate': 'Higher certificate', 'access-programme': 'Access / bridging course'
};
