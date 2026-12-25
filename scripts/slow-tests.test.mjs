import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { secondsOf, slowTestsOf } from './slow-tests.mjs';

const DESKTOP = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'apps', 'desktop');

test('secondsOf reads the time of each file from a job log', () => {
  const log = [
    '2026-12-24T10:00:00Z  \u001b[32m✓\u001b[39m unit  src/ledger-core/row.test.ts (4 tests) 1200ms',
    '2026-12-24T10:00:01Z  ❯ unit  src/notify-relay/send.test.tsx (3 tests | 1 failed) 30500ms',
    '2026-12-24T10:00:02Z    ✓ sends one note 300ms',
  ].join('\n');
  assert.deepEqual(secondsOf({ log }), {
    'src/ledger-core/row.test.ts': 1.2,
    'src/notify-relay/send.test.tsx': 30.5,
  });
});

test('slowTestsOf keeps the median of the files that take ten seconds or more', () => {
  const runs = [
    { 'a.test.ts': 9, 'b.test.ts': 40, 'c.test.ts': 12 },
    { 'a.test.ts': 30, 'b.test.ts': 20, 'c.test.ts': 14 },
    { 'a.test.ts': 8, 'b.test.ts': 31, 'c.test.ts': 90 },
  ];
  assert.deepEqual(slowTestsOf({ runs }), { 'b.test.ts': 31, 'c.test.ts': 14 });
});

test('the committed list still names mostly files that exist', () => {
  const paths = Object.keys(
    JSON.parse(readFileSync(resolve(DESKTOP, 'src/test/slow-tests.json'), 'utf8')),
  );
  const gone = paths.filter((path) => !existsSync(resolve(DESKTOP, path)));
  assert.ok(
    gone.length * 4 <= paths.length,
    `write the list again with node scripts/slow-tests.mjs, these files are gone:\n${gone.join('\n')}`,
  );
});
