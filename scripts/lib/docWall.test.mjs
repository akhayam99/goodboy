import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { longDocLines, PAGES_OVER_THE_WALL, reportLines } from './docWall.mjs';

const withPages = ({ sizes, check }) => {
  const root = mkdtempSync(join(tmpdir(), 'doc-wall-'));
  try {
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
    for (const [path, size] of Object.entries(sizes)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), 'a'.repeat(size));
    }
    check({ root });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

describe('longDocLines', () => {
  it('fails on an agent page over 25,000 characters and on AGENTS.md over 14,000', () => {
    withPages({
      sizes: { 'AGENTS.md': 14_001, 'docs/board.md': 25_001, 'docs/lanes.md': 25_000 },
      check: ({ root }) => {
        const lines = longDocLines({ root });
        assert.equal(lines.length, 2);
        assert.match(lines[0], /AGENTS\.md: 14001 characters, over 14000/);
        assert.match(lines[1], /docs\/board\.md: 25001 characters, over 25000/);
      },
    });
  });

  it('leaves a listed page, a guide and an outside page alone', () => {
    withPages({
      sizes: { 'docs/board.md': 25_001, 'docs/features/board.md': 30_000, 'SECURITY.md': 30_000 },
      check: ({ root }) => {
        assert.deepEqual(longDocLines({ root, listed: ['docs/board.md'] }), []);
      },
    });
  });

  it('fails on a listed page that is under the wall or gone', () => {
    withPages({
      sizes: { 'docs/board.md': 200 },
      check: ({ root }) => {
        const lines = longDocLines({ root, listed: ['docs/board.md', 'docs/gone.md'] });
        assert.equal(lines.length, 2);
        assert.match(lines[0], /docs\/board\.md: under the wall or gone, take its name out/);
      },
    });
  });
});

describe('reportLines', () => {
  it('lists agent pages over 14,000 characters, the largest first', () => {
    withPages({
      sizes: { 'docs/a.md': 15_000, 'docs/b.md': 26_000, 'docs/c.md': 14_000 },
      check: ({ root }) => {
        assert.deepEqual(reportLines({ root }), ['26000 docs/b.md', '15000 docs/a.md']);
      },
    });
  });
});

describe('PAGES_OVER_THE_WALL', () => {
  it('names each page once, in order', () => {
    assert.deepEqual(PAGES_OVER_THE_WALL, [...new Set(PAGES_OVER_THE_WALL)].sort());
  });
});
