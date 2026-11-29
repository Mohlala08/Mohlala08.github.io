import test from 'node:test';
import assert from 'node:assert/strict';
import { extractColtechHosts, guessSlugs, pickHost } from '../scripts/discover-coltech.mjs';

test('extractColtechHosts finds college portals and ignores the vendor homepage', () => {
  const html = '<a href="https://motheo.coltech.co.za/login">Apply</a> <a href="https://www.coltech.co.za">Coltech</a> <a href="HTTP://SCC.COLTECH.CO.ZA/">x</a>';
  assert.deepEqual(extractColtechHosts(html).sort(), ['motheo.coltech.co.za', 'scc.coltech.co.za']);
});
test('guessSlugs builds likely sub-domains', () => {
  assert.ok(guessSlugs('South Cape TVET College').includes('scc'));
  assert.ok(guessSlugs('Majuba TVET College').includes('majuba'));
  assert.ok(guessSlugs('Western College for TVET (Westcol)').length > 0);
});
test('pickHost prefers the host that matches the college name', () => {
  assert.equal(pickHost(['other.coltech.co.za', 'lovedale.coltech.co.za'], 'Lovedale TVET College'), 'lovedale.coltech.co.za');
  assert.equal(pickHost([], 'X TVET College'), null);
});
