import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = resolve(REPO, 'scripts/check-doc-refs.mjs');
const MAX_RECIPE_LINES = 40;

const runOn = ({ root }) =>
  spawnSync('node', [SCRIPT], { env: { ...process.env, DOC_REFS_ROOT: root }, encoding: 'utf8' });

const makeFixture = ({ doc }) => {
  const root = mkdtempSync(join(tmpdir(), 'doc-refs-'));
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
  mkdirSync(join(root, 'apps/desktop/src/features/live'), { recursive: true });
  writeFileSync(join(root, 'apps/desktop/src/features/live/a.ts'), 'export const a = 1;\n');
  mkdirSync(join(root, 'docs'), { recursive: true });
  writeFileSync(join(root, 'docs/owner.md'), doc);
  execFileSync('git', ['add', '.'], { cwd: root });
  return root;
};

test('a glob that matches a file passes', () => {
  const root = makeFixture({ doc: '| live | `apps/desktop/src/features/live/**` |\n' });
  const result = runOn({ root });
  assert.doesNotMatch(result.stderr, /Docs name what does not exist/);
});

test('a glob that matches nothing fails and names doc and line', () => {
  const root = makeFixture({ doc: 'text\n| dead | `apps/desktop/src/components/Gone/**` |\n' });
  const result = runOn({ root });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /docs\/owner\.md:2 glob apps\/desktop\/src\/components\/Gone\/\*\*/);
});

test('every glob in the real docs matches a file', () => {
  const result = runOn({ root: REPO });
  assert.equal(result.status, 0, result.stderr);
});

test('each recipe is at most 40 lines', () => {
  const dir = resolve(REPO, 'docs/recipes');
  const files = readdirSync(dir).filter((name) => name.endsWith('.md'));
  assert.ok(files.length >= 11);
  for (const name of files) {
    const lines = readFileSync(join(dir, name), 'utf8').trimEnd().split('\n').length;
    assert.ok(lines <= MAX_RECIPE_LINES, `${name} has ${lines} lines`);
  }
});

test('a file name that no tracked file carries fails and names doc and line', () => {
  const root = makeFixture({ doc: 'text\nSee `Gone.test.tsx` for it.\n' });
  const result = runOn({ root });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /docs\/owner\.md:2 file Gone\.test\.tsx/);
});

test('a test file in a folder that does not hold it fails, and the folder it has passes', () => {
  const root = makeFixture({ doc: 'See `live/a.test.ts`.\nSee `gone/a.test.ts`.\n' });
  writeFileSync(join(root, 'apps/desktop/src/features/live/a.test.ts'), 'export const b = 1;\n');
  execFileSync('git', ['add', '.'], { cwd: root });
  const result = runOn({ root });
  assert.match(result.stderr, /docs\/owner\.md:2 file gone\/a\.test\.ts/);
  assert.doesNotMatch(result.stderr, /docs\/owner\.md:1 /);
});

test('a pnpm script that no package has fails and names doc and line', () => {
  const root = makeFixture({ doc: 'Run `pnpm check:live`.\n```\npnpm check:gone\n```\n' });
  writeFileSync(join(root, 'package.json'), '{ "scripts": { "check:live": "true" } }\n');
  execFileSync('git', ['add', '.'], { cwd: root });
  const result = runOn({ root });
  assert.match(result.stderr, /docs\/owner\.md:3 script pnpm check:gone/);
  assert.doesNotMatch(result.stderr, /docs\/owner\.md:1 /);
});

test('a file name carried by a tracked file passes', () => {
  const root = makeFixture({ doc: 'See `a.ts` for it.\n' });
  const result = runOn({ root });
  assert.doesNotMatch(result.stderr, /Docs name what does not exist/);
});

test('a test file that is not tracked yet passes, and one that git ignores fails', () => {
  const root = makeFixture({ doc: 'See `Other/index.test.tsx`.\nSee `Skipped/index.test.tsx`.\n' });
  const features = join(root, 'apps/desktop/src/features');
  writeFileSync(join(root, '.gitignore'), '/apps/desktop/src/features/Skipped/\n');
  for (const name of ['Other', 'Skipped']) {
    mkdirSync(join(features, name), { recursive: true });
    writeFileSync(join(features, name, 'index.test.tsx'), 'export const b = 1;\n');
  }
  const result = runOn({ root });
  assert.doesNotMatch(result.stderr, /docs\/owner\.md:1 /);
  assert.match(result.stderr, /docs\/owner\.md:2 file Skipped\/index\.test\.tsx/);
});

test('a link to a file that does not exist fails, with a title, a heading or neither', () => {
  const doc = [
    '[a](gone.md)',
    '[b](gone.md "title")',
    "[c](gone.md 'title')",
    '[d](gone.md#rows "title")',
    '<a href="gone.md">e</a>',
    '[f](owner.md "title") [g](../docs/owner.md) [h](https://example.com/gone.md "title")',
  ].join('\n');
  const result = runOn({ root: makeFixture({ doc }) });
  assert.notEqual(result.status, 0);
  for (const number of [1, 2, 3, 4, 5]) {
    assert.match(result.stderr, new RegExp(`docs/owner\\.md:${number} link docs/gone\\.md`));
  }
  assert.doesNotMatch(result.stderr, /docs\/owner\.md:6 /);
});
