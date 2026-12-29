// @vitest-environment node
import { queryCallOf } from '@goodboy/core/query-call';
import { readFileSync, readdirSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');

const ROOTS = ['apps/desktop/src', 'packages/core/src', 'packages/ui/src', 'website/src'];

const SPELLING = /\$(?:env:)?GOODBOY_BIN/;

const THE_ONE_FUNCTION = 'packages/core/src/query-call/queryProgramOf.ts';

const WHAT_AN_AGENT_TYPED = 'packages/core/src/permissions/ownToolTokenOf.ts';

const PROTOCOL = join(REPO_ROOT, 'apps/desktop/src-tauri/src/query_bridge/protocol.rs');

type RootParams = {
  readonly root: string;
};

const sourcesOf = ({ root }: RootParams): ReadonlyArray<string> =>
  readdirSync(join(REPO_ROOT, root), { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path))
    .map((path) => join(REPO_ROOT, root, path));

describe('the call an agent types', () => {
  it('is spelled in one place, so no text can name a form its system does not run', () => {
    const spelled = ROOTS.flatMap((root) => sourcesOf({ root }))
      .filter((path) => SPELLING.test(readFileSync(path, 'utf8')))
      .map((path) => relative(REPO_ROOT, path).split(sep).join('/'))
      .sort();

    expect(spelled).toEqual([WHAT_AN_AGENT_TYPED, THE_ONE_FUNCTION].sort());
  });

  it('reads the same in the help the program prints', () => {
    const rust = readFileSync(PROTOCOL, 'utf8');
    const constantOf = (system: string): string =>
      `#[cfg(${system})]\npub const INVOCATION: &str = `;

    expect(rust).toContain(
      `${constantOf('windows')}${JSON.stringify(queryCallOf({ isWindows: true }))};`,
    );
    expect(rust).toContain(
      `${constantOf('not(windows)')}${JSON.stringify(queryCallOf({ isWindows: false }))};`,
    );
  });
});
