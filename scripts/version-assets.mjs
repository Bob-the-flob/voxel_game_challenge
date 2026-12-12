import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const index = new URL('index.html', root);
const html = readFileSync(index, 'utf8');
const { dependencies: { three } } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const modules = readdirSync(root, { withFileTypes: true })
  .filter((file) => file.isFile() && file.name.endsWith('.js') && file.name !== 'vite.config.js')
  .map((file) => file.name).sort();

// Normalize the generated fields before hashing, so repeated runs are idempotent.
const release = /(<meta name="terracraft-release" content=")[^"]*("\s*\/?>)/;
const css = /(<link rel="stylesheet" href="\.\/style\.css)(?:\?v=[^"]*)?("\s*\/?>)/;
const entry = /(<script type="module" src="\.\/bootstrap\.js)(?:\?v=[^"]*)?("><\/script>)/;
const importMap = /<script type="importmap">[\s\S]*?<\/script>/;
if (![release, css, entry, importMap].every((pattern) => pattern.test(html))) {
  throw new Error('Could not locate the source asset tags in index.html');
}
const normalized = html.replace(release, '$1$2').replace(css, '$1$2').replace(entry, '$1$2').replace(importMap, '');
const hash = createHash('sha256').update(normalized).update(three);
for (const name of [...modules, 'style.css']) hash.update(name).update('\0').update(readFileSync(new URL(name, root))).update('\0');
const version = hash.digest('hex').slice(0, 12);

const imports = { three: `https://cdn.jsdelivr.net/npm/three@${three}/build/three.module.js` };
for (const name of modules) {
  if (name === 'bootstrap.js') continue; // The HTML entry uses its own versioned src.
  imports[`./${name}`] = `./${name}?v=${version}`;
}
const map = JSON.stringify({ imports }, null, 2).split('\n').map((line) => `    ${line}`).join('\n');
const next = html
  .replace(release, (_, before, after) => `${before}${version}${after}`)
  .replace(css, (_, before, after) => `${before}?v=${version}${after}`)
  .replace(entry, (_, before, after) => `${before}?v=${version}${after}`)
  .replace(importMap, `<script type="importmap">\n${map}\n  </script>`);

if (process.argv.includes('--check')) {
  if (next !== html) throw new Error('The source asset version is stale. Run npm run version-assets and commit index.html.');
} else if (next !== html) {
  writeFileSync(index, next);
  console.log(`Versioned source assets: ${version}`);
}
