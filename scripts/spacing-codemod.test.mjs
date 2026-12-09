import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { filesOf, fixFor, renameOf, rowsOf, run, transformText } from './spacing-codemod.mjs';

const AUDIT = [
  '| file:line | class | role | fix | reason |',
  '| --- | --- | --- | --- | --- |',
  '| `features/x/Row.tsx:3` | `gap-3` | stack | `gap-4` | sibling blocks or fields: default 16 |',
  '| `features/x/Row.tsx:5` | `gap-3` | inline row | `gap-2` | controls in a row: tight 8 |',
  '| `features/x/Row.tsx:7` | `p-3` | card inner padding | `p-4` | card is 16 |',
  '| `features/x/Row.tsx:8` | `py-3` | pane or row padding | `py-4 on a pane; keep 12 on one row` | 12 allowed on one row |',
  '| `features/x/Row.tsx:9` | `gap-6` | section stack | `gap-8` | sections: 32 |',
  '| `ui/components/Card.tsx:2` | `pb-3` | padding as spacer | `pb-4` | 16 |',
  '| `features/x/Row.tsx:11` | vertical divider | keep: split edge |  |  |',
].join('\n');

describe('rowsOf', () => {
  it('reads the file, line, class and a single class fix from every audit row', () => {
    const rows = rowsOf({ text: AUDIT });
    assert.deepEqual(rows.get('apps/desktop/src/features/x/Row.tsx')?.slice(0, 2), [
      { line: 3, cls: 'gap-3', fix: 'gap-4' },
      { line: 5, cls: 'gap-3', fix: 'gap-2' },
    ]);
    assert.equal(rows.get('packages/ui/src/components/Card.tsx')?.[0]?.fix, 'pb-4');
  });

  it('keeps no fix for a row that names several or none', () => {
    const rows = rowsOf({ text: AUDIT }).get('apps/desktop/src/features/x/Row.tsx') ?? [];
    assert.equal(rows.find((row) => row.cls === 'py-3')?.fix, null);
    assert.equal(rows.length, 6);
  });
});

describe('renameOf', () => {
  it('names a gap of 8, 16 and 32 and a padding of 16, 24 and 32', () => {
    assert.equal(renameOf({ utility: 'gap-2' }), 'gap-tight');
    assert.equal(renameOf({ utility: 'gap-x-4' }), 'gap-x-default');
    assert.equal(renameOf({ utility: 'gap-y-8' }), 'gap-y-section');
    assert.equal(renameOf({ utility: 'p-4' }), 'p-default');
    assert.equal(renameOf({ utility: 'px-6' }), 'px-inset');
    assert.equal(renameOf({ utility: 'pb-8' }), 'pb-section');
  });

  it('leaves the inner values, lateral padding and off scale values alone', () => {
    ['gap-0.5', 'gap-1', 'p-2', 'px-3', 'gap-3', 'pl-4'].forEach((utility) => {
      assert.equal(renameOf({ utility }), utility);
    });
  });
});

describe('fixFor', () => {
  const rows = rowsOf({ text: AUDIT }).get('apps/desktop/src/features/x/Row.tsx');

  it('takes the one fix a file has for a class', () => {
    assert.deepEqual(fixFor({ rows, utility: 'p-3', line: 40 }), {
      fix: 'p-4',
      isAmbiguous: false,
    });
  });

  it('picks by line when the file has several fixes, and reports when the line moved', () => {
    assert.deepEqual(fixFor({ rows, utility: 'gap-3', line: 5 }), {
      fix: 'gap-2',
      isAmbiguous: false,
    });
    assert.deepEqual(fixFor({ rows, utility: 'gap-3', line: 6 }), { fix: null, isAmbiguous: true });
  });
});

describe('transformText', () => {
  const rows = rowsOf({ text: AUDIT }).get('apps/desktop/src/features/x/Row.tsx');

  it('renames the on scale classes and applies the audit fix with its name', () => {
    const text = [
      'const a = <div className="flex gap-2 px-6 md:pb-8" />;',
      'const b = <div className="gap-6" />;',
      'const c = <div className="gap-4 gap-1 p-2 px-3" />;',
    ].join('\n');
    const result = transformText({ text, rows });
    assert.equal(
      result.text,
      [
        'const a = <div className="flex gap-tight px-inset md:pb-section" />;',
        'const b = <div className="gap-section" />;',
        'const c = <div className="gap-default gap-1 p-2 px-3" />;',
      ].join('\n'),
    );
    assert.equal(result.changes.length, 5);
    assert.deepEqual(result.review, []);
  });

  it('keeps an off scale class it cannot decide and lists it for review', () => {
    const text = 'x\nx\nx\nx\nx\nx\nx\n<div className="py-3 gap-3" />';
    const result = transformText({ text, rows });
    assert.equal(result.text, text);
    assert.deepEqual(
      result.review.map(({ line, utility }) => `${line} ${utility}`),
      ['8 py-3', '8 gap-3'],
    );
  });

  it('lists every off scale class when no audit is given', () => {
    const result = transformText({ text: '<div className="gap-3 p-3 gap-2" />', rows: [] });
    assert.equal(result.text, '<div className="gap-3 p-3 gap-tight" />');
    assert.equal(result.review.length, 2);
  });

  it('is idempotent', () => {
    const once = transformText({ text: '<div className="gap-3 gap-2" />', rows });
    const twice = transformText({ text: once.text, rows });
    assert.equal(twice.text, once.text);
    assert.equal(twice.changes.length, 0);
  });
});

describe('run', () => {
  const build = () => {
    const root = mkdtempSync(join(tmpdir(), 'spacing-codemod-'));
    const files = {
      'apps/desktop/src/features/x/Row.tsx': 'const a = <div className="gap-2 p-3" />;\n',
      'apps/desktop/src/features/x/Row.test.tsx': 'const a = <div className="gap-2" />;\n',
      'apps/desktop/src/features/x/__tests__/a.tsx': 'const a = <div className="gap-2" />;\n',
      'apps/desktop/src/app/components/MockScene/a.tsx': 'const a = <div className="gap-2" />;\n',
      'apps/desktop/src/features/x/notes.md': 'gap-2\n',
    };
    Object.entries(files).forEach(([path, text]) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    });
    return { root, files };
  };

  it('never touches tests, MockScene or non source files', () => {
    const { root } = build();
    const names = filesOf({ folder: join(root, 'apps/desktop/src') }).map((full) =>
      full.slice(root.length + 1),
    );
    assert.deepEqual(names, ['apps/desktop/src/features/x/Row.tsx']);
    rmSync(root, { recursive: true });
  });

  it('prints a dry run by default and writes only with the flag', () => {
    const { root, files } = build();
    const auditText = AUDIT;
    const messages = [];
    const folder = join(root, 'apps/desktop/src/features');
    const target = join(root, 'apps/desktop/src/features/x/Row.tsx');
    const dry = run({ folder, auditText, isWriting: false, log: (m) => messages.push(m), root });
    assert.equal(dry.changedLines, 2);
    assert.equal(readFileSync(target, 'utf8'), files['apps/desktop/src/features/x/Row.tsx']);
    assert.match(messages.join('\n'), /Row\.tsx:1 {2}gap-2 -> gap-tight/);
    assert.match(messages.join('\n'), /dry run: 2 classes in 1 files, 0 need review/);
    run({ folder, auditText, isWriting: true, log: () => {}, root });
    assert.equal(
      readFileSync(target, 'utf8'),
      'const a = <div className="gap-tight p-default" />;\n',
    );
    assert.equal(
      readFileSync(join(root, 'apps/desktop/src/features/x/Row.test.tsx'), 'utf8'),
      files['apps/desktop/src/features/x/Row.test.tsx'],
    );
    rmSync(root, { recursive: true });
  });
});
