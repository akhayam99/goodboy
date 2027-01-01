import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { doorOf, unreachedLines } from './docReach.mjs';

const TREE = {
  'AGENTS.md': '[map](docs/README.md)',
  'docs/README.md': '[auto](auto.md) [one](adr/one.md)',
  'docs/auto.md': '[chat](auto/chat.md)',
  'docs/auto/chat.md': '[notes](../../packages/core/NOTES.md)',
  'docs/adr/one.md': '# One',
  'packages/core/NOTES.md': '# Notes',
};

const linesOf = ({ changes = {} }) =>
  unreachedLines({ pages: new Map(Object.entries({ ...TREE, ...changes })) });

describe('unreachedLines', () => {
  it('passes a tree where links lead to every page, at any depth', () => {
    assert.deepEqual(linesOf({}), []);
  });

  it('fails on a page that no link leads to', () => {
    const lines = linesOf({ changes: { 'docs/auto/chat.md': '# Chat' } });
    assert.deepEqual(lines, [
      'packages/core/NOTES.md:1 no link leads here from AGENTS.md or docs/README.md: link it from the page before it',
    ]);
  });

  it('fails when the door of a folder leaves a page out, even if another page links it', () => {
    const lines = linesOf({
      changes: {
        'docs/auto/chat.md': '[rows](rows.md) [n](../../packages/core/NOTES.md)',
        'docs/auto/rows.md': '# Rows',
      },
    });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^docs\/auto\/rows\.md:1 docs\/auto\.md is the door of its folder/);
  });

  it('does not take a link to the folder for a link to its pages', () => {
    const lines = linesOf({ changes: { 'docs/README.md': '[auto](auto.md) [adr](./adr/)' } });
    assert.match(lines[0], /^docs\/adr\/one\.md:1 docs\/README\.md is the door/);
  });
});

describe('doorOf', () => {
  it('names the page beside the folder, the docs map without one, and none outside docs', () => {
    const pages = new Map(Object.entries(TREE));
    assert.equal(doorOf({ path: 'docs/auto/chat.md', pages }), 'docs/auto.md');
    assert.equal(doorOf({ path: 'docs/adr/one.md', pages }), 'docs/README.md');
    assert.equal(doorOf({ path: 'packages/core/NOTES.md', pages }), null);
    assert.equal(
      doorOf({ path: 'packages/ui/design/layout.md', pages }),
      'packages/ui/DESIGN-SYSTEM.md',
    );
  });
});
