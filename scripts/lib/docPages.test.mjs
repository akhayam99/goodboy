import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { linksOf, listPages, proseLines } from './docPages.mjs';

describe('listPages', () => {
  it('lists tracked and new pages, and no ignored, deleted or changelog page', () => {
    const root = mkdtempSync(join(tmpdir(), 'doc-pages-'));
    try {
      execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
      mkdirSync(join(root, 'docs'));
      for (const name of ['CHANGELOG.md', 'docs/kept.md', 'docs/gone.md', 'docs/mine.md']) {
        writeFileSync(join(root, name), '# Harborline\n');
      }
      writeFileSync(join(root, '.gitignore'), 'docs/mine.md\n');
      execFileSync('git', ['add', '.'], { cwd: root });
      rmSync(join(root, 'docs/gone.md'));
      writeFileSync(join(root, 'docs/new.md'), '# Northwind\n');
      assert.deepEqual(listPages({ root }).sort(), ['docs/kept.md', 'docs/new.md']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('linksOf', () => {
  it('reads each link from the root of the repository, with its line and heading', () => {
    const text = 'a [b](../DESIGN.md#motion)\n\n[c](./auto/) [d](#here) [e](auto.md "title")';
    assert.deepEqual(linksOf({ path: 'docs/a.md', text }), [
      { number: 1, target: 'DESIGN.md', heading: 'motion' },
      { number: 3, target: 'docs/auto', heading: undefined },
      { number: 3, target: 'docs/a.md', heading: 'here' },
      { number: 3, target: 'docs/auto.md', heading: undefined },
    ]);
  });
});

describe('proseLines', () => {
  it('keeps the line numbers and drops the fences with what is in them', () => {
    const lines = proseLines({ text: 'one\n```bash\ntwo\n```\nthree' });
    assert.deepEqual(
      lines.map(({ line, number }) => [line, number]),
      [
        ['one', 1],
        ['three', 5],
      ],
    );
  });
});
