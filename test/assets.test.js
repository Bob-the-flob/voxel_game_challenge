import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build } from 'vite';

const root = new URL('../', import.meta.url);

function resourceURLs(html) {
  return [...html.matchAll(/<script type="module"[^>]*src="([^"]+)"|<link rel="(?:stylesheet|modulepreload)"[^>]*href="([^"]+)"/g)]
    .map((match) => match[1] ?? match[2]);
}

test('source deployment versions the entry, CSS and save module with the current content hash', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('scripts/version-assets.mjs', root)), '--check']);
  const html = readFileSync(new URL('index.html', root), 'utf8');
  const version = html.match(/name="terracraft-release" content="([\da-f]{12})"/)[1];
  const imports = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  assert.match(html, /<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate"/);
  assert.deepEqual(resourceURLs(html), [`./style.css?v=${version}`, `./bootstrap.js?v=${version}`]);
  assert.equal(imports['./game.js'], `./game.js?v=${version}`);
  assert.equal(imports['./save.js'], `./save.js?v=${version}`);
  for (const [key, value] of Object.entries(imports)) if (key.startsWith('./')) assert.equal(value, `${key}?v=${version}`);
});

test('Vite output uses content-hashed CSS and JS with subdirectory-safe references', async () => {
  const result = await build({ root: fileURLToPath(root), logLevel: 'silent', build: { write: false } });
  const output = Array.isArray(result) ? result[0].output : result.output;
  const outNames = new Set(output.map((entry) => entry.fileName));
  const html = output.find((entry) => entry.fileName === 'index.html').source;
  const urls = resourceURLs(html);
  assert.ok(urls.some((url) => url.endsWith('.css')) && urls.some((url) => url.endsWith('.js')));
  for (const url of urls) {
    assert.match(url, /^\.\/assets\/[\w-]+-[\w-]{8,}\.(?:css|js)$/);
    assert.ok(outNames.has(url.slice(2)), url);
    assert.ok(new URL(url, 'https://example.test/project/').pathname.startsWith('/project/assets/'));
  }
  const chunks = output.filter((entry) => entry.type === 'chunk');
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.match(chunk.fileName, /^assets\/[\w-]+-[\w-]{8,}\.js$/);
    for (const url of [...chunk.imports, ...chunk.dynamicImports]) assert.ok(outNames.has(url), url);
  }
});
