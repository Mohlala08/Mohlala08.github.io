// The Course Finder's "where are we in the application year" banner.
// Pure logic (no DOM), unit-tested in tests/season.test.mjs. It works the phase out from the programme
// closing dates already in the data, plus web/data/calendar.json (NSFAS dates, late-application windows),
// so it changes by itself as dates pass. Nobody needs to edit it during the year.

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FMT = new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
const fmt = iso => FMT.format(new Date(`${iso}T12:00:00`));
export const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return isoDay(d); };

function when(iso, today) {
  if (iso === today) return 'closes today';
  if (iso === addDays(today, 1)) return 'closes tomorrow';
  return `closes ${fmt(iso)}`;
}
const link = (url, text) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>` : text);

/** NSFAS sentence for the current cycle, or '' when there is nothing useful to say. */
function nsfasLine(n, intake, today) {
  if (!n || (n.year !== intake && n.year !== intake + 1)) return '';
  const name = link(n.url, `NSFAS ${n.year}`);
  if (n.opens && today < n.opens) return `${name} applications open on ${fmt(n.opens)}.`;
  if (n.closes && today <= n.closes) return `${name} applications are open until ${fmt(n.closes)} - apply early.`;
  if (n.closes && n.year === intake) return `${name} applications closed on ${fmt(n.closes)}.`;
  return '';
}

/**
 * @param sets      [{ uni: {id, shortName}, data: {intake, programmes: [{closing}]} }]
 * @param calendar  parsed web/data/calendar.json (may be null)
 * @param today     ISO date 'YYYY-MM-DD'
 * @returns {{ title: string, html: string }}
 */
export function seasonBanner(sets, calendar, today) {
  const intake = Math.max(0, ...sets.map(s => s.data.intake || 0));
  const current = sets.filter(s => s.data.intake === intake);
  // Per university: its next closing date still ahead, and whether we know any closing date at all.
  const unis = current.map(s => {
    const dates = s.data.programmes.map(p => p.closing).filter(Boolean).sort();
    return { uni: s.uni, known: dates.length > 0, next: dates.find(d => d >= today) || null };
  }).filter(u => u.known);
  const open = unis.filter(u => u.next).sort((a, b) => a.next.localeCompare(b.next) || a.uni.shortName.localeCompare(b.uni.shortName));
  const stale = today > `${intake}-03-31`;
  // Once the cycle is over, "NSFAS <intake> closed" is old news - only mention the next NSFAS year then.
  const nsfas = stale && calendar?.nsfas?.year === intake ? '' : nsfasLine(calendar?.nsfas, intake, today);
  const nextYear = `Applications for ${intake + 1} usually open around April.`;
  const parts = [];
  let title;

  if (stale) {
    // The data is for a cycle that has ended - the next prospectuses are not in yet.
    title = `Applications for ${intake + 1} are coming up.`;
    parts.push(`Most universities open in April and close between May and October. We add each university’s dates as its new prospectus comes out.`);
  } else if (open.length) {
    const list = open.slice(0, 5).map(u => `<strong>${esc(u.uni.shortName)}</strong> (${when(u.next, today)})`).join(', ');
    const more = open.length > 5 ? ` and ${open.length - 5} more` : '';
    if (open.length <= unis.length / 2) {
      title = `Most ${intake} applications have closed.`;
      parts.push(`Still open: ${list}${more}. Some courses at a university can close earlier than others - check each course below.`);
    } else {
      title = `${intake} applications are open.`;
      parts.push(`Closing next: ${list}${more}. Some courses close earlier than others - check the date on each course.`);
    }
    const unknown = sets.length - unis.length;
    if (unknown > 0) parts.push(`We don’t have closing dates for ${unknown} other universit${unknown === 1 ? 'y' : 'ies'} yet - check their websites.`);
  } else {
    title = `${intake} applications have closed.`;
    const late = (calendar?.late || []).filter(l => !l.closes || l.closes >= today);
    if (late.length) {
      const byId = id => current.find(s => s.uni.id === id)?.uni.shortName || id.toUpperCase();
      const items = late.map(l => {
        const name = `<strong>${esc(byId(l.university))}</strong>`;
        const what = link(l.url, esc(l.label));
        if (l.opens && today < l.opens) return `${name}: ${what}, opens ${fmt(l.opens)}${l.closes ? `, closes ${fmt(l.closes)}` : ''}`;
        if (l.closes) return `${name}: ${what}, ${when(l.closes, today)}`;
        return `${name}: ${what} - dates not announced yet`;
      });
      parts.push(`Late and space-available applications: ${items.join('; ')}. Other universities may also take late applications if they have space - check their websites.`);
    } else {
      parts.push('Some universities take late or space-available applications after matric results come out (usually mid-January) - check their websites or call admissions.');
    }
    if (calendar?.placementHelp && today.slice(5, 7) <= '03') parts.push(link(calendar.placementHelp.url, esc(calendar.placementHelp.label)));
    parts.push(nextYear);
  }
  if (nsfas) parts.push(nsfas);
  return { title, html: parts.join(' ') };
}
