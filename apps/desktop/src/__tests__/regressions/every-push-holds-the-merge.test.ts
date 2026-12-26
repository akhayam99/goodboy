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

type NameParams = {
  readonly name: RegExp;
  readonly under?: string;
};

const filesNaming = ({ name, under = '' }: NameParams): ReadonlyArray<string> =>
  SOURCES.filter(({ path, text }) => path.startsWith(under) && name.test(text))
    .map(({ path }) => path)
    .sort();

const textOf = (path: string): string => SOURCES.find((source) => source.path === path)?.text ?? '';

const RUN = 'store/runtime/auto/';
const GITHUB = 'store/slices/github/';
const ENGINE = 'features/history/historyEngine.ts';
const GH = 'features/integrations/github/github.ts';

describe('every push takes a yes for an older commit back first', () => {
  it('knows every file that names a push, called, returned or passed on', () => {
    expect(filesNaming({ name: /git_push/ })).toEqual([ENGINE, GH]);
    expect(filesNaming({ name: /\b(gitPush|pushWithLease)\b/ })).toEqual([
      ENGINE,
      GH,
      `${GITHUB}forcePushSessionBranch.ts`,
      `${GITHUB}pushExpectedLease.ts`,
      `${GITHUB}pushSessionBranch.ts`,
    ]);
  });

  it('reaches them only through pushBranch, behind the merge guard', () => {
    const name = /\b(pushSessionBranch|forcePushSessionBranch|pushExpectedLease)\b/;
    expect(filesNaming({ name })).toEqual([
      `${GITHUB}branchPushResult.ts`,
      `${GITHUB}forcePushSessionBranch.ts`,
      `${GITHUB}pushBranch.ts`,
      `${GITHUB}pushExpectedLease.ts`,
      `${GITHUB}pushSessionBranch.ts`,
    ]);
    expect(textOf(`${GITHUB}branchPushResult.ts`)).toContain('import type { pushSessionBranch }');
    expect(textOf(`${GITHUB}forcePushSessionBranch.ts`)).toContain(
      'import type { pushSessionBranch }',
    );

    const text = textOf(`${GITHUB}pushBranch.ts`);
    expect(text).toContain('currentMergeGuardPort()');
    expect(text.match(/\brun\(\{/g)).toHaveLength(2);
    expect(text).toContain('result = await guarded({');
  });

  it('holds the merge in each push of a run, the put back included', () => {
    expect(filesNaming({ name: /\bpushBranch\b/, under: RUN })).toEqual([
      `${RUN}createRealAutoPorts.ts`,
      `${RUN}executePublish.ts`,
      `${RUN}ports.ts`,
      `${RUN}publishAct.ts`,
      `${RUN}pushAutoBranch.ts`,
      `${RUN}resolveChild/repairedChildOf.ts`,
    ]);
    for (const path of [`${RUN}executePublish.ts`, `${RUN}publishAct.ts`]) {
      expect(textOf(path)).toContain('return withMergeHeld({');
    }
  });

  it('holds it when an agent pushed by itself', () => {
    expect(textOf(`${RUN}finish/attributionOf.ts`)).toContain('await withMergeHeld({');
  });
});
