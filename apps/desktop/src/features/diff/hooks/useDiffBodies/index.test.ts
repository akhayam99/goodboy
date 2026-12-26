// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { FileDiff } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../store/storyHarness';
import { useDiffBodies } from '.';

const WORKTREE = '/repo/ledger-core';

const sectionOf = (path: string, after: string): string =>
  [
    `diff --git a/${path} b/${path}`,
    'index 1111111..2222222 100644',
    `--- a/${path}`,
    `+++ b/${path}`,
    '@@ -1 +1 @@',
    '-before',
    `+${after}`,
    '',
  ].join('\n');

const entryOf = (path: string): FileDiff => ({
  path,
  status: 'modified',
  additions: 1,
  deletions: 1,
  binary: false,
  hunks: [],
});

let bodies: Record<string, string> = {};
let bodyReads: Array<string> = [];

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  bodies = {
    'refunds.ts': sectionOf('refunds.ts', 'rounded'),
    'ledger.ts': sectionOf('ledger.ts', 'posted'),
  };
  bodyReads = [];
  stubStoryInvoke({
    worktree_diff_file: ({ path }: { readonly path: string }) => {
      bodyReads.push(path);
      return bodies[path] ?? '';
    },
  });
});

afterEach(cleanup);

type HookProps = {
  readonly baseFiles: ReadonlyArray<FileDiff>;
  readonly patch: string;
};

const FIRST_FILES = [entryOf('refunds.ts'), entryOf('ledger.ts')];

const open = (initial: HookProps) =>
  renderHook(
    (props: HookProps) =>
      useDiffBodies({
        ...props,
        isLazy: true,
        worktreePath: WORKTREE,
        baseBranch: null,
        sourceKey: 'source',
        patchRead: 'read',
      }),
    { initialProps: initial },
  );

const lineOf = (file: FileDiff | undefined): string | undefined =>
  file?.hunks[0]?.lines.find((line) => line.kind === 'add')?.text;

describe('useDiffBodies after the files change', () => {
  const firstPatch = sectionOf('refunds.ts', 'rounded') + sectionOf('ledger.ts', 'posted');

  it('reads a loaded body again when its file changed, and keeps the old one until then', async () => {
    const { result, rerender } = open({ baseFiles: FIRST_FILES, patch: firstPatch });
    act(() => result.current.bodies?.request({ path: 'refunds.ts' }));
    await waitFor(() =>
      expect(result.current.bodies?.stateOf({ path: 'refunds.ts' })).toBe('loaded'),
    );
    bodies['refunds.ts'] = sectionOf('refunds.ts', 'rounded to the cent');
    const nextPatch =
      sectionOf('refunds.ts', 'rounded to the cent') + sectionOf('ledger.ts', 'posted');

    rerender({ baseFiles: [entryOf('refunds.ts'), entryOf('ledger.ts')], patch: nextPatch });

    expect(result.current.bodies?.stateOf({ path: 'refunds.ts' })).toBe('loaded');
    await waitFor(() =>
      expect(lineOf(result.current.files.find((file) => file.path === 'refunds.ts'))).toContain(
        'to the cent',
      ),
    );
  });

  it('does not read a body again when its file did not change', async () => {
    const { result, rerender } = open({ baseFiles: FIRST_FILES, patch: firstPatch });
    act(() => result.current.bodies?.request({ path: 'ledger.ts' }));
    await waitFor(() =>
      expect(result.current.bodies?.stateOf({ path: 'ledger.ts' })).toBe('loaded'),
    );
    const readsBefore = bodyReads.length;
    const nextPatch = sectionOf('refunds.ts', 'rounded up') + sectionOf('ledger.ts', 'posted');

    rerender({ baseFiles: [entryOf('refunds.ts'), entryOf('ledger.ts')], patch: nextPatch });
    await act(async () => undefined);

    expect(bodyReads.length).toBe(readsBefore);
  });
});
