// Builds the deployable site: copies web/ to _site/ and stamps every CSS/JS/data URL with the build id,
// so after a deploy phones load the new files together instead of mixing cached old and new ones.
// Usage: node scripts/build-site.mjs [build-id]   (CI passes the commit id; default = timestamp)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'web');
const OUT = path.join(ROOT, '_site');
const build = (process.argv[2] || Date.now().toString(36)).slice(0, 12).replace(/[^a-z0-9]/gi, '');

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });
fs.rmSync(path.join(OUT, '_frame.html'), { force: true });

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p); else if (/\.(html|js)$/.test(f.name)) files.push(p);
  }
})(OUT);

let stamped = 0;
const bump = () => { stamped++; return `?v=${build}`; };
for (const file of files) {
  let s = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.html')) {
    // <script src="js/app.js"> and <link href="css/styles.css">
    s = s.replace(/((?:src|href)="(?:js|css)\/[^"?#]+\.(?:js|css))"/g, (m, a) => `${a}${bump()}"`);
  } else {
    // import ... from './x.js'  |  import './x.js'  |  import('./x.js')
    s = s.replace(/((?:from|import)\s*\(?\s*['"]\.{1,2}\/[^'"?]+\.js)(['"])/g, (m, a, q) => `${a}${bump()}${q}`);
    if (file.endsWith(path.join('js', 'config.js'))) {
      if (!s.includes("build: 'dev'")) throw new Error("config.js: build: 'dev' marker not found");
      s = s.replace("build: 'dev'", `build: '${build}'`);
    }
  }
  fs.writeFileSync(file, s);
}
console.log(`Built _site/ (build ${build}): ${stamped} file references stamped in ${files.length} files.`);
