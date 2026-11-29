// My Applications: a private, on-device tracker (no account). See store.js.
import { renderLayout, toast } from './layout.js';
import { loadJSON, resolveLink } from './data.js';
import { esc, closingText } from './ui.js';
import { TYPE_LABELS } from './match.js';
import { STATUSES, getApplications, updateApplication, removeApplication, addManual, getChecklist, saveChecklist, exportBackup, importBackup } from './store.js';

renderLayout({
  page: 'applications.html',
  eyebrow: 'Your tracker',
  title: 'My Applications',
  intro: 'Where you applied, your reference numbers, what is still outstanding and what came back. Saved on this phone only, no account needed.'
});
const [universities, status, tvet] = await Promise.all([
  loadJSON('data/universities.json'),
  loadJSON('data/link-status.json', { optional: true }),
  loadJSON('data/tvet.json')
]);
document.getElementById('instList').innerHTML = [...universities.map(u => u.name), ...tvet.map(c => c.name)].sort()
  .map(n => `<option value="${esc(n)}">`).join('');

const DOCS = [
  ['id', 'Certified copy of my ID (or birth certificate)'],
  ['results', 'Grade 11 final results / Grade 12 results'],
  ['proof-payment', 'Proof of application-fee payment (where required)'],
  ['guardian-id', 'Certified copy of parent/guardian ID'],
  ['residence', 'Proof of residence'],
  ['nsfas', 'NSFAS application submitted (my.nsfas.org.za)'],
  ['email', 'My own email address and a password I will remember']
];
const listEl = document.getElementById('appList');
const statusLabel = Object.fromEntries(STATUSES);

function render() {
  const apps = getApplications();
  const n = s => apps.filter(a => s.includes(a.status)).length;
  document.getElementById('stats').innerHTML = [
    ['Saved', apps.length], ['Applied', n(['applied', 'docs', 'pending', 'provisional', 'accepted', 'waitlisted', 'declined'])],
    ['Waiting', n(['applied', 'docs', 'pending', 'waitlisted'])], ['Offers', n(['provisional', 'accepted'])]
  ].map(([l, v]) => `<div class="card stat"><b>${v}</b><span class="small muted">${l}</span></div>`).join('');

  if (!apps.length) {
    listEl.innerHTML = `<div class="card empty"><p><strong>No applications yet.</strong></p><p>Find courses you qualify for in the Course Finder and press <em>Save</em>, or add one on this page.</p><a class="btn btn-primary" href="index.html">Open Course Finder</a></div>`;
    return;
  }
  listEl.innerHTML = apps.map(a => {
    const uni = universities.find(u => u.id === a.uniId) || universities.find(u => u.name === a.institution);
    const close = a.closing ? closingText(a.closing) : null;
    const links = uni ? ['apply', 'status'].map(k => {
      const { url } = resolveLink(uni, k, status);
      return `<a class="btn btn-secondary btn-sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-track="${k === 'apply' ? 'apply_click' : 'status_check_click'}" data-uni="${esc(uni.shortName)}">${k === 'apply' ? 'Apply' : 'Check status'}</a>`;
    }).join('') : '';
    return `<article class="card app-item" data-id="${esc(a.id)}">
      <div class="prog-top">
        <div>
          ${a.type ? `<span class="badge">${esc(TYPE_LABELS[a.type] || a.type)}</span>` : ''} <span class="badge badge-teal">${esc(statusLabel[a.status] || a.status)}</span>
          <h3 style="margin-top:.35rem">${esc(a.programme)}</h3>
          <div class="muted small">${esc(a.institution)}${close ? ` · <span class="${close.closed ? 'closed' : ''}">${esc(close.text)}</span>` : ''}</div>
        </div>
        <button class="icon-btn" data-del aria-label="Remove ${esc(a.programme)}">×</button>
      </div>
      <div class="fields">
        <div class="field"><label>Status<select data-f="status">${STATUSES.map(([v, l]) => `<option value="${v}"${a.status === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <div class="field"><label>Reference / student number<input data-f="reference" value="${esc(a.reference)}" autocomplete="off"></label></div>
        <div class="field"><label>Date applied<input type="date" data-f="appliedOn" value="${esc(a.appliedOn)}"></label></div>
        <div class="field full"><label>Notes<textarea data-f="notes" placeholder="e.g. Paid R240 on 3 May. Need to upload final results.">${esc(a.notes)}</textarea></label></div>
      </div>
      ${links ? `<div class="btn-row" style="margin-top:.75rem">${links}</div>` : ''}
    </article>`;
  }).join('');
}
render();

let timer;
listEl.addEventListener('input', e => {
  const f = e.target.dataset.f; if (!f) return;
  const id = e.target.closest('[data-id]').dataset.id;
  clearTimeout(timer);
  timer = setTimeout(() => updateApplication(id, { [f]: e.target.value }), 300);
});
listEl.addEventListener('change', e => {
  if (e.target.dataset.f !== 'status') return;
  updateApplication(e.target.closest('[data-id]').dataset.id, { status: e.target.value });
  render(); toast('Status updated');
});
listEl.addEventListener('click', e => {
  if (!e.target.closest('[data-del]')) return;
  const card = e.target.closest('[data-id]');
  if (!confirm(`Remove "${card.querySelector('h3').textContent}" from your list?`)) return;
  removeApplication(card.dataset.id); render();
});

document.getElementById('addForm').addEventListener('submit', e => {
  e.preventDefault();
  const institution = document.getElementById('inst').value.trim();
  const programme = document.getElementById('prog').value.trim();
  if (!institution || !programme) return;
  addManual({ institution, programme, uniId: universities.find(u => u.name === institution)?.id });
  e.target.reset(); render(); toast('Added');
});

const checks = getChecklist();
const clEl = document.getElementById('checklist');
clEl.innerHTML = DOCS.map(([k, l]) => `<li><label><input type="checkbox" data-k="${k}"${checks[k] ? ' checked' : ''}> ${esc(l)}</label></li>`).join('');
clEl.addEventListener('change', e => { checks[e.target.dataset.k] = e.target.checked; saveChecklist(checks); });

document.getElementById('exportBtn').addEventListener('click', () => {
  const blob = new Blob([exportBackup()], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `my-applications-${new Date().toISOString().slice(0, 10)}.json` });
  a.click(); URL.revokeObjectURL(a.href);
});
document.getElementById('importFile').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    if (getApplications().length && !confirm('Restoring replaces the list on this device. Continue?')) return;
    const n = importBackup(await file.text());
    render(); toast(`Restored ${n} application${n === 1 ? '' : 's'}`);
    setTimeout(() => location.reload(), 900);
  } catch (err) { alert(err.message || 'Could not read that file.'); } finally { e.target.value = ''; }
});
