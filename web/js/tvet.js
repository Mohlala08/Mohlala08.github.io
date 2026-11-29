import { renderLayout } from './layout.js';
import { loadJSON } from './data.js';
import { esc } from './ui.js';

renderLayout({
  page: 'tvet.html',
  eyebrow: 'All 50 public colleges',
  title: 'TVET colleges',
  intro: 'Every public TVET college, by province. Colleges marked “apply online” use a student portal where you can apply and check your status.'
});
const [colleges, status] = await Promise.all([
  loadJSON('data/tvet.json'),
  loadJSON('data/link-status.json', { optional: true })
]);
const portals = colleges.filter(c => c.portal).length;
document.getElementById('tvetNote').textContent = `${portals} of ${colleges.length} colleges have an online application portal listed. For the others, apply through the college website or in person.`;
const provinces = [...new Set(colleges.map(c => c.province))].sort();
document.getElementById('prov').innerHTML = `<option value="">All provinces</option>${provinces.map(p => `<option>${esc(p)}</option>`).join('')}`;

const listEl = document.getElementById('list');
function card(c) {
  const res = status?.results?.[`tvet.${c.id}`];
  const href = res?.ok && res.url ? res.url : c.website;
  const pres = status?.results?.[`tvet.${c.id}.portal`];
  const portalDead = pres?.ok === false && !pres?.unreachable;
  const portalUrl = pres?.ok && pres.url ? pres.url : c.portal?.url;
  const portal = c.portal && !portalDead;
  const link = (url, label, evt, cls) => `<a class="btn ${cls} btn-sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-track="${evt}" data-uni="${esc(c.name)}">${label}</a>`;
  return `<article class="card uni">
    <div><div class="uni-name">${esc(c.name)}</div><div class="muted small">${esc(c.province)}</div></div>
    ${portal ? '<p class="uni-fact">✓ Apply and check status online</p>' : ''}
    ${res?.ok === false && !res?.unreachable ? '<p class="small closed">Website may be down - try again later.</p>' : ''}
    <div class="btn-row">
      ${portal ? link(portalUrl, 'Apply online', 'apply_click', 'btn-primary') + link(portalUrl, 'Check status', 'status_check_click', 'btn-secondary') : ''}
      ${link(href, 'College website', 'website_click', 'btn-secondary')}
    </div>
  </article>`;
}
function render() {
  const t = document.getElementById('q').value.trim().toLowerCase();
  const p = document.getElementById('prov').value;
  const items = colleges.filter(c => (!p || c.province === p) && `${c.name} ${c.province}`.toLowerCase().includes(t));
  listEl.innerHTML = items.length ? items.map(card).join('') : '<div class="card empty">No colleges found.</div>';
}
render();
document.getElementById('q').addEventListener('input', render);
document.getElementById('prov').addEventListener('change', render);
