// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { desktopSources, isTestSource } from '../helpers/sourceImports';

const SRC = join(__dirname, '..', '..');

const SOURCES = desktopSources()
  .filter(
    (path) => !isTestSource(path) && !path.includes('MockScene') && !path.includes('/testing/'),
  )
  .map((path) => ({ path, text: readFileSync(join(SRC, path), 'utf8') }));

type CallParams = {
  readonly call: RegExp;
  readonly under?: string;
};

const callersOf = ({ call, under = '' }: CallParams): ReadonlyArray<string> =>
  SOURCES.filter(({ path, text }) => path.startsWith(under) && call.test(text))
    .map(({ path }) => path)
    .sort();

const textOf = (path: string): string => SOURCES.find((source) => source.path === path)?.text ?? '';

const RUN = 'store/runtime/auto/';
const GITHUB = 'store/slices/github/';

describe('every push takes a yes for an older commit back first', () => {
  it('knows the three functions that push for the app', () => {
    expect(callersOf({ call: /await (gitPush|pushWithLease)\(/ })).toEqual([
      `${GITHUB}forcePushSessionBranch.ts`,
      `${GITHUB}pushExpectedLease.ts`,
      `${GITHUB}pushSessionBranch.ts`,
    ]);
  });

  it('reaches them only through pushBranch, behind the merge guard', () => {
    const callers = callersOf({
      call: /(await|return) (pushSessionBranch|forcePushSessionBranch|pushExpectedLease)\(/,
    });
    expect(callers).toEqual([`${GITHUB}pushBranch.ts`]);

    const text = textOf(`${GITHUB}pushBranch.ts`);
    expect(text).toContain('currentMergeGuardPort()');
    expect(text.match(/\brun\(\{/g)).toHaveLength(2);
    expect(text).toContain('result = await guarded({');
  });

  it('holds the merge in each push of a run, the put back included', () => {
    const callers = callersOf({ call: /ports\s*\.pushBranch\(/, under: RUN });
    expect(callers).toEqual([`${RUN}executePublish.ts`, `${RUN}publishAct.ts`]);
    for (const path of callers) {
      expect(textOf(path)).toContain('return withMergeHeld({');
    }
  });

  it('holds it when an agent pushed by itself', () => {
    expect(textOf(`${RUN}finish/attributionOf.ts`)).toContain('await withMergeHeld({');
  });
});
