import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { deadHeadingLines, deadMessageLines } from './docHeadings.mjs';

const TARGET = [
  '# Board',
  '## Rows',
  '## Rows',
  '<a id="lanes"></a>',
  '## Lanes (`a/<name>/`)',
  '```',
  '## Not a heading',
  '```',
].join('\n');

const pagesOf = ({ doc }) =>
  new Map([
    ['docs/board.md', TARGET],
    ['docs/auto/chat.md', doc],
  ]);

const deadIn = ({ doc }) => deadHeadingLines({ pages: pagesOf({ doc }) });

describe('deadHeadingLines', () => {
  it('passes a heading, its double, an explicit anchor and a heading of the same page', () => {
    const doc = [
      '# Chat',
      '[a](../board.md#rows) [b](../board.md#rows-1) [c](../board.md#lanes)',
      '[d](#chat) <a href="../board.md#rows">e</a>',
    ].join('\n');
    assert.deepEqual(deadIn({ doc }), []);
  });

  it('names the file, the line and the fix of a dead heading', () => {
    const lines = deadIn({ doc: '# Chat\n\nSee [rows](../board.md#rows-2).' });
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^docs\/auto\/chat\.md:3 docs\/board\.md#rows-2 is no heading/);
  });

  it('fails on a dead heading of the same page and on one that sits in a code block', () => {
    assert.equal(deadIn({ doc: '[a](#gone) [b](../board.md#not-a-heading)' }).length, 2);
  });

  it('leaves links in code blocks and links to other sites alone', () => {
    const doc = ['```', '[a](../board.md#gone)', '```', '[b](https://example.com/a.md#gone)'];
    assert.deepEqual(deadIn({ doc: doc.join('\n') }), []);
  });
});

describe('deadMessageLines', () => {
  const deadOf = ({ text }) =>
    deadMessageLines({
      pages: pagesOf({ doc: '# Chat' }),
      sources: new Map([['scripts/rules/a.mjs', text]]),
    });

  it('passes a link that resolves and a sentence with a page in it', () => {
    assert.deepEqual(
      deadOf({ text: "hint: 'one row (docs/board.md#rows)',\n'Read README.md, then stop'" }),
      [],
    );
  });

  it('fails on a dead heading and on a page that is not at that path', () => {
    const lines = deadOf({ text: "'(docs/board.md#gone)'\n'(board.md#rows)'" });
    assert.match(lines[0], /^scripts\/rules\/a\.mjs:1 docs\/board\.md#gone is no heading/);
    assert.match(lines[1], /^scripts\/rules\/a\.mjs:2 board\.md is no page/);
  });

  it('fails on a heading written in words, also when the line ends there', () => {
    const lines = deadOf({
      text: "'(docs/board.md, Rows)'\n`docs/board.md, ` +\n'(docs/board.md, rule 2)'",
    });
    assert.equal(lines.length, 3);
    assert.match(lines[0], /write path\/from\/root\.md#heading/);
  });
});
