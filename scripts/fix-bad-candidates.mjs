// Removes wrongly "discovered" candidates (e.g. a Fees PDF saved as a prospectus, a status page saved as apply).
// Only touches candidates whose source starts with "discovered". Safe to run more than once.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPenalized } from './discover-links.mjs';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'data', 'universities.json');
const universities = JSON.parse(fs.readFileSync(file, 'utf8'));
let removed = 0;
for (const u of universities) {
  for (const kind of ['prospectus', 'apply', 'status']) {
    u.links[kind] = u.links[kind].filter(c => {
      if (!String(c.source).startsWith('discovered')) return true;
      const url = new URL(c.url);
      if (isPenalized(kind, `${url.hostname}${url.pathname}`)) { console.log(`removed ${u.shortName}.${kind}: ${c.url}`); removed++; return false; }
      return true;
    });
  }
}
fs.writeFileSync(file, JSON.stringify(universities, null, 2) + '\n');
console.log(removed ? `\nRemoved ${removed} bad candidate(s). Now run: npm run check-links` : 'Nothing to remove.');
