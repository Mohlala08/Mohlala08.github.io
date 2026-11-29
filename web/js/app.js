// Course Finder page: marks -> APS -> every programme the learner qualifies for (or nearly does).
import { renderLayout, toast } from './layout.js';
import { loadJSON } from './data.js';
import { esc, programmeCard } from './ui.js';
import { validateEntries, calculateAps, apsPoints, LIFE_ORIENTATION } from './aps.js';
import { matchAll, apsFor, APS_RULES, TYPE_LABELS } from './match.js';
import { getMarks, saveMarks, toggleApplication } from './store.js';
import { track } from './analytics.js';
import { seasonBanner, isoDay } from './season.js';

renderLayout({
  page: 'index.html',
  eyebrow: 'Course Finder · free',
  title: 'See what you can study with your marks',
  intro: 'Enter your Grade 12 marks, or your latest Grade 11 or June results, to see every degree, diploma, extended programme and higher certificate you qualify for at South Africa’s public universities.'
});

const [universities, subjects, status, index, calendar] = await Promise.all([
  loadJSON('data/universities.json'),
  loadJSON('data/subjects.json'),
  loadJSON('data/link-status.json', { optional: true }),
  loadJSON('data/programmes/index.json'),
  loadJSON('data/calendar.json', { optional: true })
]);
// One university's file failing (weak signal) must not break the whole finder: skip it and say so.
const loaded = await Promise.allSettled(index.map(async e => ({
  uni: universities.find(u => u.id === e.university), entry: e, data: await loadJSON(`data/programmes/${e.file}`)
})));
const sets = loaded.filter(r => r.status === 'fulfilled' && r.value.uni).map(r => r.value);
const missing = index.filter((e, i) => loaded[i].status === 'rejected').map(e => universities.find(u => u.id === e.university)?.shortName || e.university);
const uniById = id => universities.find(u => u.id === id);

// ---------- season note & coverage ----------
// Works out the phase (open / closing / closed / late applications) from the data, so it updates by itself.
const season = seasonBanner(sets, calendar, isoDay(new Date()));
document.getElementById('seasonNote').innerHTML = `<div class="alert alert-info"><strong>${season.title}</strong> ${season.html}</div>`;
const total = sets.reduce((n, s) => n + s.data.programmes.length, 0);
const latest = Math.max(0, ...sets.map(s => s.data.intake || 0));
const older = sets.filter(s => s.data.intake < latest).map(s => s.uni.shortName);
document.getElementById('coverage').innerHTML = `<p style="margin-top:.5rem">${total.toLocaleString('en-ZA')} programmes · ${sets.length} public universities${
  older.length ? ` · ${esc(older.join(' and '))} still on ${Math.min(...sets.map(s => s.data.intake || latest))} requirements` : ''}</p>${
  missing.length ? `<div class="alert alert-warn">Could not load courses for ${esc(missing.join(', '))}. <a href="">Reload the page</a> to try again.</div>` : ''}`;

// ---------- marks form ----------
const rowsEl = document.getElementById('subjectRows');
const DEFAULT = [['English First Additional Language', ''], ['Mathematics', ''], [LIFE_ORIENTATION, ''], ['', ''], ['', ''], ['', ''], ['', '']];
const options = sel => `<option value="">Choose a subject</option>${subjects.map(s => `<option${s === sel ? ' selected' : ''}>${esc(s)}</option>`).join('')}`;
let rowSeq = 0;
function rowHtml([subject, mark]) {
  const id = `r${rowSeq++}`;
  return `<div class="subject-row">
    <label class="sr-only" for="${id}s">Subject</label><select id="${id}s" class="subj">${options(subject)}</select>
    <label class="sr-only" for="${id}m">Mark %</label><input id="${id}m" class="mark" type="number" inputmode="numeric" min="0" max="100" placeholder="%" value="${esc(mark)}">
    <button type="button" class="icon-btn" aria-label="Remove subject" data-remove>×</button>
    <span class="level small muted" aria-live="polite">${levelHint(mark)}</span>
  </div>`;
}
function levelHint(mark) {
  const m = parseInt(mark, 10);
  return Number.isNaN(m) || m < 0 || m > 100 ? '' : `Level ${apsPoints(m)}`;
}
function renderRows(rows) { rowsEl.innerHTML = rows.map(rowHtml).join(''); }
const readRows = () => [...rowsEl.querySelectorAll('.subject-row')].map(r => [r.querySelector('.subj').value, r.querySelector('.mark').value]);
// Older saved marks used plain "English" - most learners take it as First Additional Language.
renderRows((getMarks() || DEFAULT).map(([s, m]) => [s === 'English' ? 'English First Additional Language' : s, m]));

rowsEl.addEventListener('input', e => {
  if (e.target.classList.contains('mark')) e.target.closest('.subject-row').querySelector('.level').textContent = levelHint(e.target.value);
  saveMarks(readRows());
});
rowsEl.addEventListener('change', () => saveMarks(readRows()));
rowsEl.addEventListener('click', e => {
  if (!e.target.closest('[data-remove]')) return;
  e.target.closest('.subject-row').remove();
  saveMarks(readRows());
});
document.getElementById('addRow').addEventListener('click', () => {
  if (rowsEl.children.length >= 10) return;
  rowsEl.insertAdjacentHTML('beforeend', rowHtml(['', '']));
  rowsEl.lastElementChild.querySelector('select').focus();
});
document.getElementById('clearRows').addEventListener('click', () => { renderRows(DEFAULT); saveMarks(readRows()); });

// ---------- results ----------
const PAGE = 40; // render in pages so phones stay fast with hundreds of results
const state = { tab: 'eligible', type: 'all', q: '', uni: 'all', matches: [], limit: PAGE };
const listEl = document.getElementById('resultList');

document.getElementById('marksForm').addEventListener('submit', e => {
  e.preventDefault();
  const entries = readRows().filter(([s, m]) => s && m !== '').map(([subject, m]) => ({ subject, mark: parseInt(m, 10) }));
  const msg = document.getElementById('formMsg');
  const { errors, warnings } = validateEntries(entries);
  if (errors.length) {
    msg.innerHTML = `<div class="alert alert-error" style="margin-top:.75rem"><ul>${errors.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    return;
  }
  msg.innerHTML = warnings.map(w => `<div class="alert alert-warn" style="margin-top:.75rem">${esc(w)}</div>`).join('');
  showAps(entries);
  state.matches = matchAll(sets, entries); state.limit = PAGE;
  track('find_courses', { event_category: 'engagement', value: calculateAps(entries).total, results: state.matches.length });
  document.getElementById('resultsIntro').hidden = true;
  document.getElementById('results').hidden = false;
  buildFilters();
  renderResults();
  if (window.innerWidth < 960) document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

function showAps(entries) {
  const { total, counted } = calculateAps(entries);
  const perUni = sets.flatMap(s => [...new Set([s.data.apsRule, ...s.data.programmes.map(p => p.apsRule).filter(Boolean)])]
    .filter(r => r !== 'standard').map(r => ({ s, r }))).map(({ s, r }) => {
    const t = apsFor(r, entries).total;
    return `<li><strong>${esc(s.uni.shortName)} ${esc(APS_RULES[r].name || 'APS')}: ${t}${APS_RULES[r].unit || ''}</strong> - ${esc(APS_RULES[r].label)}</li>`;
  }).join('');
  document.getElementById('apsBox').innerHTML = `
    <div class="aps-summary"><span class="aps-number">${total}</span><span><strong>Your APS</strong><br><span class="small muted">${esc(APS_RULES.standard.label)}</span></span></div>
    <details style="margin-top:.5rem"><summary>See how it was calculated</summary>
      <table class="aps-table"><thead><tr><th>Subject</th><th>Mark</th><th>Points</th></tr></thead>
      <tbody>${counted.map(s => `<tr><td>${esc(s.subject)}</td><td>${s.mark}%</td><td>${s.points}</td></tr>`).join('')}</tbody></table>
    </details>
    ${perUni ? `<details style="margin-top:.35rem"><summary>Some universities count differently</summary>
      <p class="small" style="margin:.5rem 0 0">We use each university’s own method when checking its courses:</p>
      <ul class="small aps-rules">${perUni}</ul></details>` : ''}`;
}

function buildFilters() {
  const types = [...new Set(state.matches.map(m => m.programme.type))];
  const order = Object.keys(TYPE_LABELS).filter(t => types.includes(t));
  document.getElementById('typeChips').innerHTML = [['all', 'All types'], ...order.map(t => [t, `${TYPE_LABELS[t]}s`.replace('ys', 'ies')])]
    .map(([v, l]) => `<button class="chip" data-type="${v}" aria-pressed="${state.type === v}">${l}</button>`).join('');
  const unis = [...new Set(state.matches.map(m => m.uni.id))];
  document.getElementById('uniFilter').innerHTML = `<option value="all">All universities</option>${unis.map(id =>
    `<option value="${id}"${state.uni === id ? ' selected' : ''}>${esc(uniById(id).name)}</option>`).join('')}`;
}

function renderResults() {
  const q = state.q.toLowerCase();
  const filtered = state.matches.filter(m => (state.type === 'all' || m.programme.type === state.type)
    && (state.uni === 'all' || m.uni.id === state.uni)
    && (!q || `${m.programme.name} ${m.programme.faculty} ${m.uni.name}`.toLowerCase().includes(q)));
  const counts = { eligible: filtered.filter(m => m.status === 'eligible').length, close: filtered.filter(m => m.status === 'close').length };
  document.getElementById('countEligible').textContent = `(${counts.eligible})`;
  document.getElementById('countClose').textContent = `(${counts.close})`;
  document.getElementById('closeHint').hidden = state.tab !== 'close';
  const shown = filtered.filter(m => m.status === state.tab);
  const more = shown.length > state.limit
    ? `<button class="btn btn-secondary btn-block" id="showMore" type="button">Show more (${shown.length - state.limit} more)</button>` : '';
  listEl.innerHTML = shown.length ? shown.slice(0, state.limit).map(m => programmeCard(m, status)).join('') + more : `<div class="card empty">${
    state.tab === 'eligible'
      ? 'No courses match these filters yet. Look at <strong>Almost there</strong>, try another type, or check the extended programmes and higher certificates.'
      : 'Nothing in this group for these filters.'}</div>`;
}

document.querySelector('.tabs').addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (!t) return;
  state.tab = t.dataset.tab; state.limit = PAGE;
  document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-selected', String(b === t)));
  renderResults();
});
document.getElementById('typeChips').addEventListener('click', e => {
  const c = e.target.closest('[data-type]'); if (!c) return;
  state.type = c.dataset.type; state.limit = PAGE;
  document.querySelectorAll('#typeChips .chip').forEach(b => b.setAttribute('aria-pressed', String(b === c)));
  renderResults();
});
document.getElementById('q').addEventListener('input', e => { state.q = e.target.value.trim(); state.limit = PAGE; renderResults(); });
document.getElementById('uniFilter').addEventListener('change', e => { state.uni = e.target.value; state.limit = PAGE; renderResults(); });

listEl.addEventListener('click', e => {
  if (e.target.id === 'showMore') { state.limit += PAGE; renderResults(); return; }
  const b = e.target.closest('[data-save]'); if (!b) return;
  const m = state.matches.find(x => x.programme.id === b.dataset.save);
  const nowSaved = toggleApplication({
    programmeId: m.programme.id, programme: m.programme.name, institution: m.uni.name, uniId: m.uni.id,
    type: m.programme.type, closing: m.programme.closing
  });
  b.setAttribute('aria-pressed', String(nowSaved));
  b.textContent = nowSaved ? '★ Saved' : '☆ Save to My Applications';
  toast(nowSaved ? 'Saved to My Applications' : 'Removed from My Applications');
  track(nowSaved ? 'save_programme' : 'unsave_programme', { event_category: 'engagement', event_label: m.programme.id });
});
