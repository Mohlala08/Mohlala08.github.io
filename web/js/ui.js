import { resolveLink } from './data.js';
import { reqLabel, minMarkFor, TYPE_LABELS, APS_RULES } from './match.js';
import { isSaved } from './store.js';

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const KINDS = [
  ['prospectus', 'Prospectus', 'prospectus_click'],
  ['apply', 'Apply', 'apply_click'],
  ['status', 'Check status', 'status_check_click']
];

export function linkButton(uni, kind, status, label, evt, cls = 'btn btn-secondary btn-sm') {
  const { url, state } = resolveLink(uni, kind, status);
  const fb = state === 'fallback';
  return `<a href="${esc(url)}" class="${cls}${fb ? ' link-fallback' : ''}" target="_blank" rel="noopener noreferrer" data-track="${evt}" data-uni="${esc(uni.shortName)}"${
    fb ? ' title="The direct page is unavailable - this opens the university website"' : ''}>${label}</a>`;
}

export function universityCard(uni, status) {
  // Every public university is in the Course Finder now, so only the fee is worth calling out.
  const fee = uni.applicationFee?.free === true ? '<p class="uni-fact">✓ No application fee</p>' : '';
  return `
    <article class="card uni">
      <div class="uni-head">
        <img class="uni-logo" src="${esc(uni.logo)}" alt="" loading="lazy" width="84" height="56">
        <div><div class="uni-name">${esc(uni.name)}</div><div class="muted small">${esc(uni.shortName)}</div></div>
      </div>
      ${fee}
      ${uni.applicationFee?.note ? `<p class="small muted">${esc(uni.applicationFee.note)}</p>` : ''}
      <div class="btn-row">${KINDS.map(([k, l, e]) => linkButton(uni, k, status, l, e)).join('')}</div>
    </article>`;
}

const DATE = new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDate = iso => (iso ? DATE.format(new Date(`${iso}T12:00:00`)) : '');

export function closingText(iso, today = new Date()) {
  if (!iso) return { text: 'Closing date: see prospectus', closed: false };
  const closed = new Date(`${iso}T23:59:59`) < today;
  return { text: closed ? `Closed ${formatDate(iso)}` : `Closes ${formatDate(iso)}`, closed };
}

/** One programme result. `m` comes from matchAll(). */
export function programmeCard(m, status) {
  const { programme: p, uni, route, result, aps } = m;
  const close = closingText(p.closing);
  const levelText = l => (l === 1 ? 'taken as a Grade 12 subject' : `level ${l} (${minMarkFor(l)}%+)`);
  const req = (r, need) => r.passType ? esc(reqLabel(r)) : `${esc(reqLabel(r))}: ${r.minMark != null ? `${need}%+` : levelText(need)}`;
  const you = x => x.req.passType ? `you: ${x.have} subject${x.have === 1 ? '' : 's'}`
    : x.note ? esc(x.note) : x.have ? `you: ${esc(x.subject || '')} ${x.pct ? `${x.have}%` : `level ${x.have}`}` : 'you: not taken';
  const rows = [
    ...result.met.map(x => `<li class="yes"><span class="mark" aria-label="Met">✓</span><span>${req(x.req, x.need ?? x.req.level)}${
      x.req.anyOther || x.req.passType ? '' : ` <span class="you">· ${you(x)}</span>`}</span></li>`),
    ...result.gaps.map(g => `<li class="no"><span class="mark" aria-label="Not met">✗</span><span>${req(g.req, g.need)} <span class="you">· ${you(g)}</span></span></li>`),
    route.aps == null
      ? `<li class="yes"><span class="mark">–</span><span>${/APS/.test(p.note || '') ? 'APS: this university uses its own method - see the note below' : 'No minimum APS stated in the prospectus'}</span></li>`
      : m.rule === 'average'
        ? `<li class="${result.apsShort ? 'no' : 'yes'}"><span class="mark">${result.apsShort ? '✗' : '✓'}</span><span>NSC average ${route.aps}% or more <span class="you">· your average: ${aps}%</span></span></li>`
        : `<li class="${result.apsShort ? 'no' : 'yes'}"><span class="mark">${result.apsShort ? '✗' : '✓'}</span><span>${APS_RULES[m.rule]?.name || 'APS'} ${route.aps} or more <span class="you">· your ${esc(uni.shortName)} ${APS_RULES[m.rule]?.name || 'APS'}: ${aps}</span></span></li>`
  ].join('');
  const otherRoutes = p.routes.length > 1
    ? `<p class="small muted">${p.routes.length} ways to qualify - we show the one closest to your marks.</p>` : '';
  // Programme-specific page (e.g. a faculty web page) wins; otherwise the prospectus PDF at the right page.
  const pdf = p.sourceUrl || (m.source?.url ? `${m.source.url}${p.page ? `#page=${p.page}` : ''}` : null);
  const saved = isSaved(p.id);
  return `
    <article class="card prog${m.status === 'eligible' ? '' : ' is-close'}" data-id="${esc(p.id)}">
      <div class="prog-kicker">
        <span class="prog-status">${m.status === 'eligible' ? '✓ You qualify' : 'Almost there'}</span>
        <span>${esc(TYPE_LABELS[p.type])}</span>
      </div>
      <h3>${esc(p.name)}</h3>
      <div class="prog-meta">
        <span><strong>${esc(uni.shortName)}</strong> · ${esc(p.faculty)}</span>
        ${!p.years ? '' : `<span>${p.years < 1 ? `${Math.round(p.years * 12)} months` : `${p.years} year${p.years > 1 ? 's' : ''}`}</span>`}
        <span>${esc(p.campuses.join(', '))}</span>
        <span class="${close.closed ? 'closed' : ''}">${esc(close.text)}</span>
      </div>
      <ul class="reqs">${rows}</ul>
      ${otherRoutes}
      ${p.recommended ? `<p class="small muted">Recommended: ${esc(p.recommended.join(', '))}</p>` : ''}
      ${m.olderIntake ? `<p class="note"><strong>Based on ${esc(uni.shortName)}’s ${m.olderIntake} prospectus</strong> - the newer one is not published yet. Requirements may change; check with the university.</p>` : ''}
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      <div class="btn-row">
        <button class="btn btn-secondary btn-sm" data-save="${esc(p.id)}" aria-pressed="${saved}">${saved ? '★ Saved' : '☆ Save to My Applications'}</button>
        ${pdf ? `<a class="btn btn-secondary btn-sm" href="${esc(pdf)}" target="_blank" rel="noopener noreferrer" data-track="prospectus_click" data-uni="${esc(uni.shortName)}">${p.sourceUrl ? 'Requirements page' : `Prospectus${p.page ? ` (p. ${p.page})` : ''}`}</a>` : ''}
        ${linkButton(uni, 'apply', status, 'Apply', 'apply_click')}
      </div>
    </article>`;
}
