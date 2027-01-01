import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { missingHeaderLines } from './docHeader.mjs';
import { PAGES_FOR_PEOPLE } from './docKinds.mjs';

const HEADER = '# Board\n\n> **Read this when** you change a row. **Not for** the lanes.\n';

const missingOf = ({ path = 'docs/board.md', text }) =>
  missingHeaderLines({ pages: new Map([[path, text]]) });

describe('missingHeaderLines', () => {
  it('passes a header on one line and one that wraps inside Not for', () => {
    const wrapped = '# Board\n\n> **Read this when** you change a row. **Not\n> for** the lanes.\n';
    assert.deepEqual(missingOf({ text: HEADER }), []);
    assert.deepEqual(missingOf({ text: wrapped }), []);
  });

  it('fails without a header, without Not for, and with a header too far down', () => {
    const late = `# Board\n${'\n'.repeat(12)}${HEADER}`;
    for (const text of ['# Board\n', '# Board\n\n> **Read this when** you ask.\n', late]) {
      const lines = missingOf({ text });
      assert.equal(lines.length, 1);
      assert.match(lines[0], /^docs\/board\.md:1 no header in the first 12 lines: write /);
    }
  });

  it('leaves guides and outside pages alone', () => {
    for (const path of [
      'docs/features/board.md',
      'README.md',
      '.github/pull_request_template.md',
    ]) {
      assert.deepEqual(missingOf({ path, text: '# Board\n' }), []);
    }
  });

  it('gives a kind and a reason to every exempt page', () => {
    for (const { kind, reason } of PAGES_FOR_PEOPLE) {
      assert.ok(['guide', 'outside'].includes(kind));
      assert.ok(reason.length > 0);
    }
  });
});
