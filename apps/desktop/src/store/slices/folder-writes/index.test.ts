// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type MountId, type SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const sessionId = brandId<SessionId>({ value: 'session' });
const mountId = brandId<MountId>({ value: 'mount-payments' });
const agentId = brandId<AgentId>({ value: 'agent-1' });
const TARGET = { sessionId, mountId, worktreePath: '/repo/payments-api' };
const FILE = { path: 'pnpm-lock.yaml', isUntracked: false, content: '100644:a1' };
const COMMIT = {
  ...TARGET,
  branch: 'hl/retry-cap',
  head: '7c41e0a',
  files: [FILE],
  message: 'Restore pnpm-lock.yaml from main',
};
const RESTORE = { ...TARGET, path: FILE.path, baseBranch: 'main', base: 'main' };
const RESTORED = {
  kind: 'done',
  outcome: {
    kind: 'restored',
    before: { oid: 'b0', mode: '100644' },
    after: { oid: 'a1', mode: '100644' },
  },
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  useAppStore.setState({
    commitPanelMountId: mountId,
    sessionPhaseRuns: {
      [sessionId]: [anAgent({ id: agentId, sessionId, name: 'The Implementer' })],
    },
  });
});

describe('commitMountFiles', () => {
  it('sends only the ticked files to the named folder, branch and commit, and closes the panel', async () => {
    const commit = vi.fn(() => ({ kind: 'done', outcome: { kind: 'committed', sha: '9f1' } }));
    stubStoryInvoke({ worktree_commit_files: commit });

    const result = await useAppStore.getState().commitMountFiles(COMMIT);

    expect(result).toEqual({ kind: 'committed' });
    expect(commit).toHaveBeenCalledWith({
      args: {
        worktreePath: '/repo/payments-api',
        branch: 'hl/retry-cap',
        head: '7c41e0a',
        files: [FILE],
        message: 'Restore pnpm-lock.yaml from main',
      },
    });
    expect(useAppStore.getState().commitPanelMountId).toBeNull();
  });

  it('can be undone, on the commit it made', async () => {
    const undo = vi.fn(() => ({ kind: 'done', outcome: { kind: 'undone' } }));
    stubStoryInvoke({
      worktree_commit_files: { kind: 'done', outcome: { kind: 'committed', sha: '9f1' } },
      worktree_undo_commit: undo,
    });
    await useAppStore.getState().commitMountFiles(COMMIT);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);

    expect(undo).toHaveBeenCalledWith({
      args: { worktreePath: '/repo/payments-api', branch: 'hl/retry-cap', sha: '9f1' },
    });
  });

  it.each([
    [
      { kind: 'busy', holder: 'agent-1' },
      { kind: 'blocked', reason: 'The Implementer writes here. Wait or stop it.' },
    ],
    [
      { kind: 'done', outcome: { kind: 'filesChanged', paths: ['pnpm-lock.yaml'] } },
      { kind: 'changed', paths: ['pnpm-lock.yaml'] },
    ],
    [
      { kind: 'done', outcome: { kind: 'branchMoved' } },
      {
        kind: 'blocked',
        reason: 'The branch moved. Read the list again. Nothing was committed.',
      },
    ],
    [
      { kind: 'done', outcome: { kind: 'refused', output: 'lint: 2 problems' } },
      { kind: 'refused', output: 'lint: 2 problems' },
    ],
  ])('keeps the panel open and offers no Undo on %j', async (answer, expected) => {
    stubStoryInvoke({ worktree_commit_files: answer });

    expect(await useAppStore.getState().commitMountFiles(COMMIT)).toEqual(expected);

    expect(useAppStore.getState().commitPanelMountId).toBe(mountId);
    expect(useAppStore.getState().undoStack).toEqual([]);
  });
});

describe('restoreMountFile', () => {
  it('remembers what came back, and Undo writes the exact text from before', async () => {
    const putBack = vi.fn(() => RESTORED);
    stubStoryInvoke({ worktree_restore_file: RESTORED, worktree_put_back_file: putBack });

    expect(await useAppStore.getState().restoreMountFile(RESTORE)).toBe(true);
    expect(useAppStore.getState().mountRestoredFiles[mountId]).toEqual([
      { path: 'pnpm-lock.yaml', base: 'main', content: '100644:a1' },
    ]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    expect(putBack).toHaveBeenCalledWith({
      args: {
        worktreePath: '/repo/payments-api',
        path: 'pnpm-lock.yaml',
        before: { oid: 'b0', mode: '100644' },
        after: { oid: 'a1', mode: '100644' },
      },
    });
    expect(useAppStore.getState().mountRestoredFiles[mountId]).toEqual([]);
  });

  it('refuses the Undo when the file changed after the restore, and says why', async () => {
    stubStoryInvoke({
      worktree_restore_file: RESTORED,
      worktree_put_back_file: { kind: 'done', outcome: { kind: 'changedSince' } },
    });
    await useAppStore.getState().restoreMountFile(RESTORE);
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });

    expect(await useAppStore.getState().undoLastOperation()).toBe(false);

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({
        error: new Error(
          'You changed this file after the restore, so Undo would lose your change.',
        ),
      }),
    );
    expect(useAppStore.getState().mountRestoredFiles[mountId]).toHaveLength(1);
  });

  it('writes nothing while an agent writes in the folder', async () => {
    stubStoryInvoke({ worktree_restore_file: { kind: 'busy', holder: 'agent-1' } });

    await expect(useAppStore.getState().restoreMountFile(RESTORE)).rejects.toThrow(
      'The Implementer writes here. Wait or stop it.',
    );

    expect(useAppStore.getState().undoStack).toEqual([]);
  });
});
