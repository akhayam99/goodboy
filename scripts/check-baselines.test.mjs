import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  allowedEntries,
  baselineEntries,
  discoverBaseFiles,
  findGrowth,
  parseExceptions,
} from './check-baselines.mjs';

const PATH = 'apps/desktop/src/__tests__/regressions/forbidden-patterns.baseline.json';

const growth = ({
  base,
  head,
  exceptions = [],
  path = PATH,
  kind = 'json',
  fileExists,
  existedAtBase,
}) =>
  findGrowth({
    files: [{ path, kind }],
    readBase: () => base,
    readHead: () => head,
    exceptions,
    fileExists,
    existedAtBase,
  });

const json = (value) => JSON.stringify(value);

describe('findGrowth on a baseline json', () => {
  it('fails when an entry grew', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'a.ts': 1 } }),
      head: json({ 'else-branch': { 'a.ts': 2 } }),
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /else-branch > a\.ts: 2 \(base 1\)/);
  });

  it('fails on a new key above zero', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'a.ts': 1 } }),
      head: json({ 'else-branch': { 'a.ts': 1, 'b.ts': 1 } }),
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /b\.ts: 1 \(base 0\)/);
  });

  it('passes a new rule key in an existing ledger, its first measured count', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'a.ts': 1 } }),
      head: json({ 'else-branch': { 'a.ts': 1 }, 'rust-else': { 'x.rs': 3 } }),
    });
    assert.deepEqual(lines, []);
  });

  it('fails a rule key the base already had when it gains a file', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'a.ts': 1 }, 'rust-else': {} }),
      head: json({ 'else-branch': { 'a.ts': 1 }, 'rust-else': { 'x.rs': 3 } }),
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /rust-else > x\.rs: 3 \(base 0\)/);
  });

  it('passes when a count falls, a key leaves or a new key is zero', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'a.ts': 3, 'b.ts': 1 } }),
      head: json({ 'else-branch': { 'a.ts': 2 }, 'rust-else': { 'x.rs': 0 } }),
    });
    assert.deepEqual(lines, []);
  });

  it('passes when the count did not move', () => {
    const text = json({ 'else-branch': { 'a.ts': 4 } });
    assert.deepEqual(growth({ base: text, head: text }), []);
  });

  it('passes a growth that an exception lists, up to its count', () => {
    const exceptions = [
      { rule: 'else-branch', file: 'a.ts', count: 2, reason: 'owner approved', release: '0.24.0' },
    ];
    const base = json({ 'else-branch': { 'a.ts': 1 } });
    assert.deepEqual(
      growth({ base, head: json({ 'else-branch': { 'a.ts': 2 } }), exceptions }),
      [],
    );
    assert.equal(
      growth({ base, head: json({ 'else-branch': { 'a.ts': 3 } }), exceptions }).length,
      1,
    );
  });

  it('matches an exception by the baseline name for a flat file', () => {
    const exceptions = [
      { rule: 'truthy-queries', file: 'a.test.ts', count: 1, reason: 'owner', release: '0.24.0' },
    ];
    const lines = growth({
      path: 'apps/desktop/src/__tests__/regressions/truthy-queries.baseline.json',
      base: json({}),
      head: json({ 'a.test.ts': 1 }),
      exceptions,
    });
    assert.deepEqual(lines, []);
  });

  it('fails a baseline file that does not exist on the base and holds debt', () => {
    const lines = growth({ base: null, head: json({ 'else-branch': { 'a.ts': 9 } }) });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /new baseline file/);
  });

  it('passes a new baseline file that starts at zero', () => {
    assert.deepEqual(growth({ base: null, head: json({ 'else-branch': { 'a.ts': 0 } }) }), []);
    assert.deepEqual(growth({ base: null, head: json({}) }), []);
  });

  it('passes a new baseline file the owner named in an exception', () => {
    const exceptions = [{ rule: 'new', file: PATH, count: 9, reason: 'x', release: '0.1.0' }];
    assert.deepEqual(
      growth({ base: null, head: json({ 'else-branch': { 'a.ts': 9 } }), exceptions }),
      [],
    );
  });

  it('fails a new baseline file that holds more than its exception allows', () => {
    const exceptions = [{ rule: 'new', file: PATH, count: 9, reason: 'x', release: '0.1.0' }];
    const lines = growth({ base: null, head: json({ 'else-branch': { 'a.ts': 10 } }), exceptions });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /new baseline file/);
  });

  it('does not take a growth exception for a new baseline file', () => {
    const exceptions = [{ rule: 'else-branch', file: 'a.ts', count: 9, reason: 'x', release: '1' }];
    assert.equal(
      growth({ base: null, head: json({ 'else-branch': { 'a.ts': 9 } }), exceptions }).length,
      1,
    );
  });

  it('fails a baseline file removed while it still held debt', () => {
    const lines = findGrowth({
      files: [],
      baseFiles: [{ path: PATH, kind: 'json' }],
      readBase: () => json({ 'else-branch': { 'a.ts': 2 } }),
      readHead: () => null,
      exceptions: [],
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /baseline removed/);
  });

  it('passes the removal of a baseline that held nothing, or one the owner named', () => {
    const removal = ({ text, exceptions = [] }) =>
      findGrowth({
        files: [],
        baseFiles: [{ path: PATH, kind: 'json' }],
        readBase: () => text,
        readHead: () => null,
        exceptions,
      });
    assert.deepEqual(removal({ text: json({ 'else-branch': { 'a.ts': 0 } }) }), []);
    assert.deepEqual(
      removal({
        text: json({ 'else-branch': { 'a.ts': 2 } }),
        exceptions: [{ rule: 'removed', file: PATH, count: 2, reason: 'x', release: '1' }],
      }),
      [],
    );
  });

  it('passes a rename or split, where the new files carry no more than the removed ones', () => {
    const OLD = 'apps/desktop/src/__tests__/regressions/old.baseline.json';
    const NEW_A = 'apps/desktop/src/__tests__/regressions/a.baseline.json';
    const NEW_B = 'apps/desktop/src/__tests__/regressions/b.baseline.json';
    const texts = new Map([
      [OLD, json({ 'else-branch': { 'a.ts': 2, 'b.ts': 1 } })],
      [NEW_A, json({ 'else-branch': { 'a.ts': 2 } })],
      [NEW_B, json({ 'else-branch': { 'b.ts': 1 } })],
    ]);
    const lines = findGrowth({
      files: [
        { path: NEW_A, kind: 'json' },
        { path: NEW_B, kind: 'json' },
      ],
      baseFiles: [{ path: OLD, kind: 'json' }],
      readBase: ({ path }) => (path === OLD ? texts.get(OLD) : null),
      readHead: ({ path }) => (path === OLD ? null : (texts.get(path) ?? null)),
      exceptions: [],
    });
    assert.deepEqual(lines, []);
  });

  it('fails a split whose new files carry more than the removed one', () => {
    const OLD = 'apps/desktop/src/__tests__/regressions/old.baseline.json';
    const NEW = 'apps/desktop/src/__tests__/regressions/new.baseline.json';
    const lines = findGrowth({
      files: [{ path: NEW, kind: 'json' }],
      baseFiles: [{ path: OLD, kind: 'json' }],
      readBase: ({ path }) => (path === OLD ? json({ 'else-branch': { 'a.ts': 1 } }) : null),
      readHead: ({ path }) => (path === OLD ? null : json({ 'else-branch': { 'a.ts': 3 } })),
      exceptions: [],
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /new baseline file/);
  });

  it('fails a baseline copied in two, where one removed file covers only one new file', () => {
    const OLD = 'apps/desktop/src/__tests__/regressions/old.baseline.json';
    const COPY_A = 'apps/desktop/src/__tests__/regressions/a.baseline.json';
    const COPY_B = 'apps/desktop/src/__tests__/regressions/b.baseline.json';
    const debt = json({ 'else-branch': { 'a.ts': 5 } });
    const lines = findGrowth({
      files: [
        { path: COPY_A, kind: 'json' },
        { path: COPY_B, kind: 'json' },
      ],
      baseFiles: [{ path: OLD, kind: 'json' }],
      readBase: ({ path }) => (path === OLD ? debt : null),
      readHead: ({ path }) => (path === OLD ? null : debt),
      exceptions: [],
    });
    assert.ok(lines.some((line) => /b\.baseline\.json: new baseline file/.test(line)));
  });

  it('reads the count of an entry that carries a reason', () => {
    const lines = growth({
      path: 'apps/desktop/src/__tests__/regressions/jargon-copy.baseline.json',
      base: json({ 'a.ts': { count: 1, reason: 'agent' } }),
      head: json({ 'a.ts': { count: 2, reason: 'agent' } }),
    });
    assert.equal(lines.length, 1);
  });
});

describe('findGrowth on a rename or a split', () => {
  it('passes a renamed file whose count did not move', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'ledgerCore.ts': 2 } }),
      head: json({ 'else-branch': { 'ledgerCoreView.ts': 2 } }),
    });
    assert.deepEqual(lines, []);
  });

  it('passes a split whose total count did not move', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'notifyRelay.ts': 3 } }),
      head: json({ 'else-branch': { 'notifyRelay.ts': 1, 'notifyRelayRows.ts': 2 } }),
    });
    assert.deepEqual(lines, []);
  });

  it('fails a split whose total count grew', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'notifyRelay.ts': 3 } }),
      head: json({ 'else-branch': { 'notifyRelay.ts': 1, 'notifyRelayRows.ts': 3 } }),
    });
    assert.deepEqual(lines, [`  - ${PATH} else-branch > notifyRelayRows.ts: 3 (base 0)`]);
  });

  it('fails a renamed file that also grew', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'ledgerCore.ts': 2 } }),
      head: json({ 'else-branch': { 'ledgerCoreView.ts': 3 } }),
    });
    assert.equal(lines.length, 1);
  });

  it('does not net a fall of one rule against a new file of another rule', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'a.ts': 2 }, any: {} }),
      head: json({ 'else-branch': { 'a.ts': 0 }, any: { 'b.ts': 2 } }),
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /any > b\.ts: 2 \(base 0\)/);
  });

  it('spends the freed count once', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'a.ts': 2 } }),
      head: json({ 'else-branch': { 'b.ts': 2, 'c.ts': 2 } }),
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /c\.ts: 2 \(base 0\)/);
  });

  it('counts only a freed file that existed on the base', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'gone.ts': 2 } }),
      head: json({ 'else-branch': { 'b.ts': 2 } }),
      existedAtBase: () => false,
    });
    assert.equal(lines.length, 1);
  });

  it('nets a rename inside a flat baseline', () => {
    const lines = growth({
      path: 'apps/desktop/src/__tests__/regressions/truthy-queries.baseline.json',
      base: json({ 'a.test.ts': 2 }),
      head: json({ 'b.test.ts': 2 }),
    });
    assert.deepEqual(lines, []);
  });

  it('passes a renamed allowlist entry whose count did not move', () => {
    const source = (body) => `const ALLOWED: Readonly<Record<string, number>> = {\n${body}\n};\n`;
    const lines = growth({
      path: 'apps/desktop/src/__tests__/x.test.ts',
      kind: 'allowed',
      base: source("  'paymentsApi.tsx': 1,"),
      head: source("  'paymentsApiPanel.tsx': 1,"),
    });
    assert.deepEqual(lines, []);
  });

  it('does not net an eslint suppression of a new rule', () => {
    const lines = growth({
      path: 'eslint-suppressions.json',
      base: json({ 'a.ts': { 'no-floating-promises': { count: 1 } } }),
      head: json({
        'a.ts': { 'no-floating-promises': { count: 0 } },
        'b.ts': { 'no-misused-promises': { count: 1 } },
      }),
    });
    assert.equal(lines.length, 1);
  });
});

describe('findGrowth on a key that names a missing file', () => {
  const missing = ({ path }) => path !== 'gone.ts';

  it('fails a key whose file does not exist', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'gone.ts': 1 } }),
      head: json({ 'else-branch': { 'gone.ts': 1 } }),
      fileExists: missing,
    });
    assert.deepEqual(lines, [
      `  - ${PATH} else-branch > gone.ts: names a file that does not exist, remove the key`,
    ]);
  });

  it('fails it in a baseline new on the base too', () => {
    const lines = growth({
      base: null,
      head: json({ 'else-branch': { 'gone.ts': 1 } }),
      fileExists: missing,
    });
    assert.ok(lines.some((line) => line.includes('names a file that does not exist')));
  });

  it('passes when the dead key is pruned', () => {
    const lines = growth({
      base: json({ 'else-branch': { 'gone.ts': 1, 'a.ts': 1 } }),
      head: json({ 'else-branch': { 'a.ts': 1 } }),
      fileExists: missing,
    });
    assert.deepEqual(lines, []);
  });

  it('reads a path nested under a rule or a count key', () => {
    const lines = growth({
      path: 'apps/desktop/src/__tests__/regressions/hand-made-notices-and-empty-lines.baseline.json',
      base: json({ 'gone.ts': { notices: 1 } }),
      head: json({ 'gone.ts': { notices: 1 } }),
      fileExists: missing,
    });
    assert.equal(lines.length, 1);
  });
});

describe('findGrowth on the eslint suppressions', () => {
  const SUPPRESSIONS = 'eslint-suppressions.json';
  const suppressions = (count) =>
    json({ 'apps/desktop/src/a.ts': { '@typescript-eslint/no-floating-promises': { count } } });

  it('fails when a suppression count grew', () => {
    const lines = growth({
      path: SUPPRESSIONS,
      base: suppressions(1),
      head: suppressions(2),
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /no-floating-promises > count: 2 \(base 1\)/);
  });

  it('passes when a suppression count falls', () => {
    assert.deepEqual(
      growth({ path: SUPPRESSIONS, base: suppressions(2), head: suppressions(1) }),
      [],
    );
  });

  it('names the rule after the file without the baseline suffix', () => {
    const entries = baselineEntries({ path: SUPPRESSIONS, text: suppressions(3) });
    assert.equal(entries[0].rule, 'eslint-suppressions');
  });
});

describe('allowedEntries', () => {
  const source = (body) => `const ALLOWED: Readonly<Record<string, number>> = {\n${body}\n};\n`;

  it('reads a number map', () => {
    const entries = allowedEntries({
      path: 'apps/desktop/src/__tests__/x.test.ts',
      text: source("  'a.tsx': 2,\n  'b.tsx': 1,"),
    });
    assert.deepEqual(
      entries.map(({ key, count }) => [key, count]),
      [
        ['ALLOWED > a.tsx', 2],
        ['ALLOWED > b.tsx', 1],
      ],
    );
  });

  it('reads an allowance with a count and a reason', () => {
    const entries = allowedEntries({
      path: 'apps/desktop/src/__tests__/x.test.ts',
      text: source("  'a.tsx': {\n    count: 3,\n    reason: 'chrome, menu',\n  },"),
    });
    assert.equal(entries[0].count, 3);
  });

  it('counts a string reason or a set member as one', () => {
    const reasons = allowedEntries({
      path: 'apps/desktop/src/__tests__/x.test.ts',
      text: source("  'a.tsx': 'list header, not a map',"),
    });
    assert.equal(reasons[0].count, 1);
    const members = allowedEntries({
      path: 'apps/desktop/src/__tests__/x.test.ts',
      text: "const ALLOWED = new Set([\n  'a.tsx',\n  'b.tsx',\n]);\n",
    });
    assert.deepEqual(
      members.map(({ key }) => key),
      ['ALLOWED > a.tsx', 'ALLOWED > b.tsx'],
    );
  });

  it('ignores a declaration that is not a map', () => {
    const entries = allowedEntries({
      path: 'apps/desktop/src/__tests__/x.test.ts',
      text: "const ALLOWED = ['app', 'components', ''].join(sep);\n",
    });
    assert.deepEqual(entries, []);
  });

  it('fails when an allowlist entry grew or a new one appears', () => {
    const path = 'apps/desktop/src/__tests__/x.test.ts';
    const lines = growth({
      path,
      kind: 'allowed',
      base: source("  'a.tsx': 1,"),
      head: source("  'a.tsx': 2,\n  'b.tsx': 1,"),
    });
    assert.equal(lines.length, 2);
  });

  it('passes when an allowlist shrinks', () => {
    const lines = growth({
      path: 'apps/desktop/src/__tests__/x.test.ts',
      kind: 'allowed',
      base: source("  'a.tsx': 2,\n  'b.tsx': 1,"),
      head: source("  'a.tsx': 1,"),
    });
    assert.deepEqual(lines, []);
  });
});

describe('parseExceptions', () => {
  it('accepts the empty list and a complete entry', () => {
    assert.deepEqual(parseExceptions({ text: '[]' }), []);
    const entry = { rule: 'r', file: 'f', count: 1, reason: 'why', release: '0.24.0' };
    assert.deepEqual(parseExceptions({ text: json([entry]) }), [entry]);
  });

  it('rejects an entry without a reason or a release', () => {
    assert.throws(() => parseExceptions({ text: json([{ rule: 'r', file: 'f', count: 1 }]) }));
    assert.throws(() =>
      parseExceptions({
        text: json([{ rule: 'r', file: 'f', count: 1, reason: '', release: '0.24.0' }]),
      }),
    );
    assert.throws(() => parseExceptions({ text: '{}' }));
  });
});

const sweep = ({ base, head, untracked = {}, exceptions = [] }) => {
  const filesOf = ({ texts }) =>
    Object.keys(texts).map((path) => ({
      path,
      kind: path.endsWith('.test.ts') ? 'allowed' : 'json',
    }));
  return findGrowth({
    files: filesOf({ texts: head }),
    baseFiles: filesOf({ texts: base }),
    readBase: ({ path }) => base[path] ?? null,
    readHead: ({ path }) => head[path] ?? untracked[path] ?? null,
    exceptions,
  });
};

const suppression = ({ rules }) =>
  json({
    'apps/desktop/src/a.ts': Object.fromEntries(
      Object.entries(rules).map(([rule, count]) => [rule, { count }]),
    ),
  });

describe('findGrowth when two eslint passes become one', () => {
  const SBE = '@typescript-eslint/strict-boolean-expressions';
  const MAIN = 'eslint-suppressions.json';
  const STRICT = 'eslint-suppressions-strict.json';

  it('passes a merged file that holds the stricter count of the file it replaces', () => {
    const lines = sweep({
      base: {
        [MAIN]: suppression({ rules: { [SBE]: 1, 'no-floating-promises': 2 } }),
        [STRICT]: suppression({ rules: { [SBE]: 3, eqeqeq: 1 } }),
      },
      head: {
        [MAIN]: suppression({ rules: { [SBE]: 3, eqeqeq: 1, 'no-floating-promises': 2 } }),
      },
    });
    assert.deepEqual(lines, []);
  });

  it('fails a merged file that grows beyond both passes', () => {
    const lines = sweep({
      base: {
        [MAIN]: suppression({ rules: { [SBE]: 1 } }),
        [STRICT]: suppression({ rules: { [SBE]: 3 } }),
      },
      head: { [MAIN]: suppression({ rules: { [SBE]: 4 } }) },
    });
    assert.equal(lines.length, 1);
  });

  it('fails a removed pass whose debt the merged file dropped', () => {
    const lines = sweep({
      base: {
        [MAIN]: suppression({ rules: { [SBE]: 1 } }),
        [STRICT]: suppression({ rules: { eqeqeq: 2 } }),
      },
      head: { [MAIN]: suppression({ rules: { [SBE]: 1 } }) },
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /eslint-suppressions-strict\.json: baseline removed/);
  });
});

describe('findGrowth on a ledger folded into another', () => {
  const LEDGER = 'apps/desktop/src/__tests__/actions/menu-shape.baseline.json';
  const TEST = 'apps/desktop/src/__tests__/actions/handBuiltMenus.test.ts';
  const allowed = "const ALLOWED: Readonly<Record<string, string>> = {\n  'a.tsx': 'menu',\n};\n";
  const folded = ({ count }) => json({ agent: { failed: 1 }, 'hand-built': { 'a.tsx': count } });

  it('passes an allowlist that becomes a section of an existing ledger', () => {
    const lines = sweep({
      base: { [LEDGER]: json({ agent: { failed: 1 } }), [TEST]: allowed },
      head: { [LEDGER]: folded({ count: 1 }) },
      untracked: { [TEST]: 'export {};' },
    });
    assert.deepEqual(lines, []);
  });

  it('fails the folded section once it grows', () => {
    const lines = sweep({
      base: { [LEDGER]: folded({ count: 1 }) },
      head: { [LEDGER]: folded({ count: 2 }) },
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /hand-built > a\.tsx: 2 \(base 1\)/);
  });
});

describe('findGrowth on the number of ledgers', () => {
  const ONE = 'apps/desktop/src/__tests__/regressions/a.baseline.json';
  const TWO = 'apps/desktop/src/__tests__/regressions/b.baseline.json';

  it('fails a new ledger that replaces none, even at zero', () => {
    const lines = sweep({
      base: { [ONE]: json({}) },
      head: { [ONE]: json({}), [TWO]: json({}) },
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /a new guard needs a guard removed/);
    assert.match(lines[0], /b\.baseline\.json/);
  });

  it('passes a new ledger that replaces one', () => {
    const lines = sweep({
      base: { [ONE]: json({}) },
      head: { [TWO]: json({}) },
    });
    assert.deepEqual(lines, []);
  });

  it('passes a split of one ledger into two, which adds no guard', () => {
    const lines = sweep({
      base: { [ONE]: json({ 'else-branch': { 'a.ts': 2, 'b.ts': 1 } }) },
      head: {
        'apps/desktop/src/__tests__/regressions/c.baseline.json': json({
          'else-branch': { 'a.ts': 2 },
        }),
        [TWO]: json({ 'else-branch': { 'b.ts': 1 } }),
      },
    });
    assert.deepEqual(lines, []);
  });

  it('passes with an owner exception that names the new ledger', () => {
    const lines = sweep({
      base: { [ONE]: json({}) },
      head: { [ONE]: json({}), [TWO]: json({}) },
      exceptions: [
        { rule: 'ledger-count', file: TWO, count: 0, reason: 'owner', release: '0.49.0' },
      ],
    });
    assert.deepEqual(lines, []);
  });
});

describe('findGrowth on a section added to an existing ledger', () => {
  const LEDGER = 'apps/desktop/src/__tests__/actions/menu-shape.baseline.json';
  const TEST = 'apps/desktop/src/__tests__/actions/handBuiltMenus.test.ts';
  const SECTION = `${LEDGER}#hand-built`;
  const baseLedger = json({ agent: { failed: 1 } });
  const withSection = ({ value }) => json({ agent: { failed: 1 }, 'hand-built': value });
  const allowed = "const ALLOWED: Readonly<Record<string, string>> = {\n  'a.tsx': 'menu',\n};\n";

  it('fails a section at zero when no guard was removed', () => {
    const lines = sweep({
      base: { [LEDGER]: baseLedger },
      head: { [LEDGER]: withSection({ value: { 'a.tsx': 0 } }) },
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /1 new ledgers against 0 removed/);
    assert.match(lines[0], /menu-shape\.baseline\.json#hand-built/);
  });

  it('fails a section above zero when no guard was removed', () => {
    const lines = sweep({
      base: { [LEDGER]: baseLedger },
      head: { [LEDGER]: withSection({ value: { 'a.tsx': 3 } }) },
    });
    assert.equal(lines.length, 2);
    assert.match(lines[0], /new ledgers against 0 removed/);
    assert.match(lines[1], /new section above zero/);
  });

  it('passes a section that carries the allowlist map it replaces', () => {
    const lines = sweep({
      base: { [LEDGER]: baseLedger, [TEST]: allowed },
      head: { [LEDGER]: withSection({ value: { 'a.tsx': 1 } }) },
      untracked: { [TEST]: 'export {};' },
    });
    assert.deepEqual(lines, []);
  });

  it('fails a section that holds more than the allowlist map it replaces', () => {
    const lines = sweep({
      base: { [LEDGER]: baseLedger, [TEST]: allowed },
      head: { [LEDGER]: withSection({ value: { 'a.tsx': 2 } }) },
      untracked: { [TEST]: 'export {};' },
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /new section above zero/);
  });

  it('fails a section that carries a path the removed map never held', () => {
    const lines = sweep({
      base: { [LEDGER]: baseLedger, [TEST]: allowed },
      head: { [LEDGER]: withSection({ value: { 'b.tsx': 1 } }) },
      untracked: { [TEST]: 'export {};' },
    });
    assert.equal(lines.length, 1);
  });

  it('passes a section at zero with an owner exception that names it', () => {
    const lines = sweep({
      base: { [LEDGER]: baseLedger },
      head: { [LEDGER]: withSection({ value: { 'a.tsx': 0 } }) },
      exceptions: [
        { rule: 'ledger-count', file: SECTION, count: 0, reason: 'owner', release: '0.49.0' },
      ],
    });
    assert.deepEqual(lines, []);
  });

  it('does not read a new file entry in a flat ledger as a section', () => {
    const lines = sweep({
      base: { [LEDGER]: json({ 'a.tsx': 1 }) },
      head: { [LEDGER]: json({ 'a.tsx': 1, 'b.tsx': 0 }) },
    });
    assert.deepEqual(lines, []);
  });
});

describe('discoverBaseFiles', () => {
  let root = '';
  const savedGitEnv = new Map();

  const write = ({ path, text }) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };

  before(() => {
    for (const key of Object.keys(process.env).filter((name) => name.startsWith('GIT_'))) {
      savedGitEnv.set(key, process.env[key]);
      delete process.env[key];
    }
    root = mkdtempSync(join(tmpdir(), 'goodboy-base-files-'));
    const run = ({ args }) =>
      execFileSync(
        'git',
        [
          '-c',
          'user.name=Acme',
          '-c',
          'user.email=ci@acme.test',
          '-c',
          'commit.gpgsign=false',
          '-c',
          'core.hooksPath=/dev/null',
          ...args,
        ],
        { cwd: root, stdio: 'ignore' },
      );
    run({ args: ['init', '-q', '-b', 'base'] });
    write({ path: 'eslint-suppressions.json', text: '{}\n' });
    write({ path: 'a.baseline.json', text: '{}\n' });
    write({ path: 'apps/desktop/src/__tests__/regressions/deep.baseline.json', text: '{}\n' });
    write({ path: 'apps/desktop/src/__tests__/regressions/notes.json', text: '{}\n' });
    write({
      path: 'apps/desktop/src/__tests__/actions/menus.test.ts',
      text: "const ALLOWED = { 'a.tsx': 'menu' };\n",
    });
    write({ path: 'apps/desktop/src/__tests__/actions/plain.test.ts', text: 'export {};\n' });
    run({ args: ['add', '-A'] });
    run({ args: ['commit', '-q', '-m', 'seed'] });
  });

  after(() => {
    rmSync(root, { recursive: true, force: true });
    for (const [key, value] of savedGitEnv) {
      process.env[key] = value;
    }
  });

  it('runs without any git variable of the caller', () => {
    assert.deepEqual(
      Object.keys(process.env).filter((name) => name.startsWith('GIT_')),
      [],
    );
  });

  it('lists every ledger at any depth, the suppression file and each allowlist', () => {
    const files = discoverBaseFiles({ base: 'base', root });
    assert.deepEqual(files.map(({ path }) => path).sort(), [
      'a.baseline.json',
      'apps/desktop/src/__tests__/actions/menus.test.ts',
      'apps/desktop/src/__tests__/regressions/deep.baseline.json',
      'eslint-suppressions.json',
    ]);
    assert.deepEqual(
      files
        .map(({ path, kind }) => `${kind}:${path}`)
        .filter((entry) => entry.startsWith('allowed')),
      ['allowed:apps/desktop/src/__tests__/actions/menus.test.ts'],
    );
  });
});

describe('findGrowth on a merge of two ledgers', () => {
  const ONE = 'apps/desktop/src/__tests__/regressions/a.baseline.json';
  const TWO = 'apps/desktop/src/__tests__/regressions/b.baseline.json';
  const MERGED = 'apps/desktop/src/__tests__/regressions/ab.baseline.json';
  const BASE_TEXTS = new Map([
    [ONE, json({ 'a.test.ts': 2, 'gone.test.ts': 4 })],
    [TWO, json({ 'a.test.ts': 1, 'b.test.ts': 3 })],
  ]);

  const merge = ({ head, fileExists }) =>
    findGrowth({
      files: [{ path: MERGED, kind: 'json' }],
      baseFiles: [
        { path: ONE, kind: 'json' },
        { path: TWO, kind: 'json' },
      ],
      readBase: ({ path }) => BASE_TEXTS.get(path) ?? null,
      readHead: ({ path }) => (path === MERGED ? json(head) : null),
      exceptions: [],
      fileExists,
    });

  it('passes when the merged ledger carries both and drops the key of a deleted file', () => {
    const lines = merge({
      head: { 'a.test.ts': 3, 'b.test.ts': 3 },
      fileExists: ({ path }) => path !== 'gone.test.ts',
    });
    assert.deepEqual(lines, []);
  });

  it('fails when the merged ledger drops the key of a file that still exists', () => {
    const lines = merge({
      head: { 'a.test.ts': 3, 'b.test.ts': 3 },
      fileExists: () => true,
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /a\.baseline\.json: baseline removed/);
  });
});
