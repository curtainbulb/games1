/** Build twice in a disposable checkout, verify the release tree, and protect the last good output. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { embedList, renderText } from '../scripts/text-list.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const publicEntries = ['.nojekyll', 'LICENSE', 'artwork-sources.json', 'assets', 'catalogue.json', 'index.html'];

async function verifyCopy(source, destination) {
  const entries = await readdir(source, { withFileTypes: true });
  assert.deepEqual((await readdir(destination)).sort(), entries.map((entry) => entry.name).sort());
  for (const entry of entries) {
    const from = join(source, entry.name);
    const to = join(destination, entry.name);
    if (entry.isDirectory()) await verifyCopy(from, to);
    else assert.deepEqual(await readFile(to), await readFile(from), entry.name);
  }
}

test('clean and repeated builds contain only public files and survive invalid source data', async (t) => {
  const checkout = await mkdtemp(join(tmpdir(), 'canon-vault-test-'));
  t.after(() => rm(checkout, { recursive: true, force: true }));
  for (const name of [...publicEntries, 'scripts', 'data', 'package.json']) {
    await cp(join(root, name), join(checkout, name), { recursive: true });
  }
  const build = () => execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: checkout, stdio: 'pipe' });
  build();
  const dist = join(checkout, 'dist');
  await mkdir(join(dist, 'unused'));
  await writeFile(join(dist, 'unused', 'old.txt'), 'stale');
  build();
  assert.deepEqual((await readdir(dist)).sort(), [...publicEntries, 'games.txt'].sort());
  await verifyCopy(join(checkout, 'assets'), join(dist, 'assets'));
  const catalogue = JSON.parse(await readFile(join(checkout, 'catalogue.json'), 'utf8'));
  const text = renderText(catalogue);
  assert.equal(await readFile(join(dist, 'games.txt'), 'utf8'), text);
  for (const { title } of catalogue.games) assert.ok(text.includes(title), title);
  const source = await readFile(join(checkout, 'index.html'), 'utf8');
  assert.equal(await readFile(join(dist, 'index.html'), 'utf8'), embedList(source, text));
  for (const name of publicEntries.filter((entry) => !['assets', 'index.html'].includes(entry))) {
    assert.deepEqual(await readFile(join(dist, name)), await readFile(join(checkout, name)), name);
  }

  const before = await readFile(join(dist, 'catalogue.json'));
  await writeFile(join(checkout, 'data/games.json'), '[]');
  assert.throws(build, /editorial catalogue is empty/i);
  assert.deepEqual(await readFile(join(dist, 'catalogue.json')), before);
  assert.deepEqual(await readFile(join(checkout, 'catalogue.json')), before);
});
