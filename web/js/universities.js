import { renderLayout } from './layout.js';
import { loadJSON } from './data.js';
import { universityCard } from './ui.js';

renderLayout({
  page: 'universities.html',
  eyebrow: 'All 26 public universities',
  title: 'Universities',
  intro: 'The official prospectus, application page and status check for every public university in South Africa. We test these links every week and replace any that stop working.'
});
const [universities, status] = await Promise.all([
  loadJSON('data/universities.json'),
  loadJSON('data/link-status.json', { optional: true })
]);
const list = document.getElementById('list');
const sorted = [...universities].sort((a, b) => a.name.localeCompare(b.name));
const render = items => {
  list.innerHTML = items.length ? items.map(u => universityCard(u, status)).join('')
    : '<div class="card empty">No university matches your search.</div>';
};
render(sorted);
document.getElementById('q').addEventListener('input', e => {
  const t = e.target.value.trim().toLowerCase();
  render(sorted.filter(u => `${u.name} ${u.shortName}`.toLowerCase().includes(t)));
});
