import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
function walk(dir) {
  return readdirSync(join(root, dir)).flatMap((f) => {
    const p = join(dir, f);
    return statSync(join(root, p)).isDirectory() ? walk(p) : [p];
  });
}
test('service worker precaches every JS and CSS file (offline completeness)', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  for (const f of [...walk('js'), ...walk('css')]) assert.ok(sw.includes(`'./${f}'`), `missing in sw.js: ${f}`);
});
