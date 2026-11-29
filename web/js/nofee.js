import { renderLayout } from './layout.js';
import { loadJSON } from './data.js';
import { universityCard } from './ui.js';

renderLayout({ page: 'no-fee.html', eyebrow: 'Save on application costs', title: 'No application fee', intro: 'These universities do not charge an application fee. Fee policies can change from year to year, so check before you apply.' });
const [universities, status] = await Promise.all([
  loadJSON('data/universities.json'),
  loadJSON('data/link-status.json', { optional: true })
]);
const free = universities.filter(u => u.applicationFee?.free === true);
document.getElementById('list').innerHTML = free.length ? free.map(u => universityCard(u, status)).join('')
  : '<div class="card empty">We have not confirmed any fee-free universities for this cycle yet. Check back soon.</div>';
