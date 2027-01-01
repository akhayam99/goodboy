import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isKnownTestPath, isTestPath, pathEndingsOf, unknownScriptsOf } from './docNames.mjs';

const endings = pathEndingsOf({
  paths: ['apps/desktop/src/board/Row/index.test.tsx', 'apps/desktop/src-tauri/src/git/tests.rs'],
});

describe('a test file with a folder in front', () => {
  it('knows a test file by its folder, not by its name alone', () => {
    assert.equal(isTestPath({ path: 'Row/index.test.tsx' }), true);
    assert.equal(isTestPath({ path: 'index.test.tsx' }), false);
    assert.equal(isTestPath({ path: 'Row/index.tsx' }), false);
  });

  it('passes the folders the file has and fails on a folder it does not have', () => {
    assert.equal(isKnownTestPath({ path: 'Row/index.test.tsx', endings }), true);
    assert.equal(isKnownTestPath({ path: '../board/Row/index.test.tsx', endings }), true);
    assert.equal(isKnownTestPath({ path: 'git/tests.rs', endings }), true);
    assert.equal(isKnownTestPath({ path: 'Lane/index.test.tsx', endings }), false);
  });
});

describe('unknownScriptsOf', () => {
  const unknownIn = ({ line, isFenced = false }) =>
    unknownScriptsOf({
      line,
      isFenced,
      scripts: new Set(['check:rules', 'test']),
      binaries: new Set(['turbo']),
    });

  it('passes scripts, pnpm commands and binaries, with flags in front', () => {
    for (const line of [
      '`pnpm check:rules`, `pnpm run test`, `pnpm --filter @goodboy/desktop test -- board`',
      '`pnpm install`, `pnpm --filter @goodboy/desktop exec vitest run`, `pnpm turbo run build`',
      '`GOODBOY_UPDATE_BASELINE=1 pnpm test`, `pnpm <script>`, `pnpm`',
      'the setup runs pnpm in the worktree',
    ]) {
      assert.deepEqual(unknownIn({ line }), [], line);
    }
  });

  it('names a script that no package has, in a code span and in a code block', () => {
    assert.deepEqual(unknownIn({ line: 'Run `pnpm check:gone`.' }), ['check:gone']);
    assert.deepEqual(unknownIn({ line: 'cd website && pnpm gone', isFenced: true }), ['gone']);
  });

  it('reads the word after run as a script, also when pnpm has a command of that name', () => {
    assert.deepEqual(unknownIn({ line: '`pnpm run install`' }), ['install']);
  });
});
