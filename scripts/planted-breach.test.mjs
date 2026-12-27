import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DESKTOP = join(ROOT, 'apps', 'desktop');
const REGRESSIONS = join('src', '__tests__', 'regressions');
const PLANTED = 'apps/desktop/src/features/planted';

const FILES = {
  'color.ts': "export const edge = '#ff8800';\n",
  'submitKey.ts':
    "export const isSubmit = (event) => event.key === 'Enter' && (event.metaKey || event.ctrlKey);\n",
  'long.ts': 'export const row = 1;\n'.repeat(700),
  'glyph.tsx': "import { PenLine } from '@goodboy/ui/icons';\n",
  'theme.ts': 'document.startViewTransition(swap);\n',
  'lookup.ts': 'export const found = state.sessions.find((s) => s.id === id);\n',
  'tauri.test.ts': "vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));\n",
  'cast.test.ts': 'const session = { id } as unknown as Session;\n',
  'door.tsx': 'export const Door = () => <span>Add workspace</span>;\n',
  'deep.ts': "import { Row } from '../session/components/Row';\n",
  'busy.tsx': '<Button onClick={() => void save()}>Save</Button>\n',
  'count.tsx': 'export const Count = () => <span>{countSlotText({ count })}</span>;\n',
  'float.tsx': 'export const Float = () => <div className="fixed z-popover" />;\n',
  'digits.ts': 'export const isPick = (event) => /^[1-9]$/.test(event.key);\n',
  'copy.tsx':
    '<Field description="one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen" />\n',
};

const BREACHES = {
  'no-token-bypass.test.ts': 'features/planted/color.ts',
  'interaction-rules.test.ts': 'has no hand-written Cmd or Ctrl plus Enter check',
  'file-lines.test.ts': 'features/planted/long.ts',
  'lucide-one-spelling-per-glyph.test.ts': 'features/planted/glyph.tsx',
  'theme-switch-is-one-paint.test.ts': 'features/planted/theme.ts',
  'lookups-by-id-use-the-index.test.ts': 'features/planted/lookup.ts',
  'hand-written-tauri-mocks.test.ts': 'features/planted/tauri.test.ts',
  'test-casts.test.ts': 'features/planted/cast.test.ts',
  'new-workspace-names.test.ts': 'keeps no retired door label in product code',
  'cross-feature-imports.test.ts': 'never adds a deep import from one feature into another',
  'busy-controls.test.ts': 'features/planted/busy.tsx',
  'numbers-are-tabular.test.ts': 'puts tabular-nums on every file that draws a count slot',
  'copy-budget.test.ts': 'features/planted/copy.tsx',
  'one-thing-hears-the-numbers.test.ts': 'features/planted/digits.ts',
  'floating-surfaces-cover-the-page.test.ts': 'marks every surface that floats',
};

let folder = '';
let results = new Map();

before(() => {
  folder = mkdtempSync(join(tmpdir(), 'goodboy-planted-'));
  const report = join(folder, 'report.json');
  mkdirSync(join(folder, 'tree', PLANTED), { recursive: true });
  for (const [name, text] of Object.entries(FILES)) {
    writeFileSync(join(folder, 'tree', PLANTED, name), text);
  }
  const run = spawnSync(
    'pnpm',
    [
      'exec',
      'vitest',
      'run',
      '--project',
      'unit',
      '--maxWorkers=3',
      '--reporter=json',
      `--outputFile=${report}`,
      ...Object.keys(BREACHES).map((name) => join(REGRESSIONS, name)),
    ],
    {
      cwd: DESKTOP,
      encoding: 'utf8',
      env: { ...process.env, GOODBOY_PLANTED_SOURCES: join(folder, 'tree') },
    },
  );
  assert.equal(run.status, 1, run.stderr);
  results = new Map(
    JSON.parse(readFileSync(report, 'utf8')).testResults.map((result) => [
      result.name.split('/').pop(),
      result,
    ]),
  );
});

after(() => {
  rmSync(folder, { recursive: true, force: true });
});

for (const [name, trace] of Object.entries(BREACHES)) {
  test(`${name} fails on the breach planted for it`, () => {
    const failures = (results.get(name)?.assertionResults ?? []).filter(
      ({ status }) => status === 'failed',
    );
    assert.ok(failures.length > 0, `${name} stayed green with a breach planted`);
    assert.ok(
      failures.some(({ fullName, failureMessages }) =>
        [fullName, ...failureMessages].join('\n').includes(trace),
      ),
      `${name} failed, and not for ${trace}`,
    );
  });
}

test('every guard that reads through treeFiles itself has a planted breach', () => {
  const readers = readdirSync(join(DESKTOP, REGRESSIONS)).filter(
    (name) =>
      /\.test\.tsx?$/.test(name) &&
      readFileSync(join(DESKTOP, REGRESSIONS, name), 'utf8').includes("'../helpers/treeFiles'"),
  );
  assert.ok(readers.length > 0);
  assert.deepEqual(
    readers.filter((name) => BREACHES[name] === undefined),
    [],
  );
});
