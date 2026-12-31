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
import {
  brandId,
  type AgentId,
  type MountId,
  type ResolveAttempt,
  type SessionId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { nowIso } from '../project-mounts/nowIso';
import { stopFolderWriter } from './stopFolderWriter';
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
const RESTORE = {
  ...TARGET,
  path: FILE.path,
  branch: 'hl/retry-cap',
  head: '7c41e0a',
  baseBranch: 'main',
  base: 'main',
};
const AT = nowIso({});
const IN_A_COPY: ResolveAttempt = {
  id: 'attempt-1',
  sessionId,
  agentId,
  prNumber: null,
  threadIds: ['note:1'],
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  effort: null,
  instructions: null,
  phase: 'running',
  mountTarget: null,
  startedAt: null,
  endedAt: null,
  error: null,
  createdAt: 1,
  batchId: null,
  copyPath: '/copies/fix',
  launchChoice: null,
};
const WRITER = { sessionId, agentId, name: 'The Implementer' };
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
      {
        kind: 'blocked',
        reason: 'The Implementer works in this folder. Stop it or wait.',
        writer: WRITER,
      },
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
        branch: 'hl/retry-cap',
        path: 'pnpm-lock.yaml',
        before: { oid: 'b0', mode: '100644' },
        after: { oid: 'a1', mode: '100644' },
        heldAs: null,
      },
    });
    expect(useAppStore.getState().mountRestoredFiles[mountId]).toEqual([]);
  });

  it('hands Undo the name the file had when the restore changed its case', async () => {
    const putBack = vi.fn(() => RESTORED);
    stubStoryInvoke({
      worktree_restore_file: {
        ...RESTORED,
        outcome: { ...RESTORED.outcome, heldAs: 'PNPM-lock.yaml' },
      },
      worktree_put_back_file: putBack,
    });

    await useAppStore.getState().restoreMountFile(RESTORE);
    await useAppStore.getState().undoLastOperation();

    expect(putBack).toHaveBeenCalledWith({
      args: expect.objectContaining({ path: 'pnpm-lock.yaml', heldAs: 'PNPM-lock.yaml' }),
    });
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
      'The Implementer works in this folder. Stop it or wait.',
    );

    expect(useAppStore.getState().undoStack).toEqual([]);
  });
});

describe('an ordinary agent at work in the folder', () => {
  type WorkParams = {
    readonly kind: 'implementer' | 'resolver' | 'auto' | 'scout';
  };

  const work = ({ kind }: WorkParams) =>
    useAppStore.setState({
      sessionPhaseRuns: {
        [sessionId]: [
          {
            ...anAgent({
              id: agentId,
              sessionId,
              name: 'The Implementer',
              status: 'running',
              kind,
            }),
            mountId,
          },
        ],
      },
    });

  it('stops a commit and a restore before the folder is asked, and names the agent', async () => {
    const commit = vi.fn();
    const restore = vi.fn();
    stubStoryInvoke({ worktree_commit_files: commit, worktree_restore_file: restore });
    work({ kind: 'implementer' });

    expect(await useAppStore.getState().commitMountFiles(COMMIT)).toEqual({
      kind: 'blocked',
      reason: 'The Implementer works in this folder. Stop it or wait.',
      writer: WRITER,
    });
    await expect(useAppStore.getState().restoreMountFile(RESTORE)).rejects.toMatchObject({
      writer: WRITER,
    });

    expect(commit).not.toHaveBeenCalled();
    expect(restore).not.toHaveBeenCalled();
  });

  it.each(['commit', 'restore'] as const)(
    'stops the Undo of a %s, offers Stop, and the Undo works once it is stopped',
    async (kind) => {
      const undo = vi.fn(() => ({ kind: 'done', outcome: { kind: 'undone' } }));
      const putBack = vi.fn(() => RESTORED);
      stubStoryInvoke({
        worktree_commit_files: { kind: 'done', outcome: { kind: 'committed', sha: '9f1' } },
        worktree_undo_commit: undo,
        worktree_restore_file: RESTORED,
        worktree_put_back_file: putBack,
      });
      const { commitMountFiles, restoreMountFile } = useAppStore.getState();
      await (kind === 'commit' ? commitMountFiles(COMMIT) : restoreMountFile(RESTORE));
      const write = kind === 'commit' ? undo : putBack;
      const emitNotification = vi.fn(async () => undefined);
      const cancelCurrentTurn = vi.fn(async () =>
        useAppStore.setState({
          agentTurnState: { [agentId]: { kind: 'idle', lastActivityAt: AT } },
        }),
      );
      useAppStore.setState({ emitNotification, cancelCurrentTurn });
      work({ kind: 'implementer' });

      expect(await useAppStore.getState().undoLastOperation()).toBe(false);
      expect(write).not.toHaveBeenCalled();
      expect(emitNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          action: expect.objectContaining({ kind: 'retry-action', label: 'Stop The Implementer' }),
        }),
      );

      await stopFolderWriter({ get: useAppStore.getState, writer: WRITER });
      expect(cancelCurrentTurn).toHaveBeenCalledWith(sessionId, agentId, 'user');
      expect(await useAppStore.getState().undoLastOperation()).toBe(true);
      expect(write).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['auto', 'scout'] as const)(
    'does not wait for a %s, which writes no file',
    async (kind) => {
      stubStoryInvoke({ worktree_restore_file: RESTORED });
      work({ kind });

      expect(await useAppStore.getState().restoreMountFile(RESTORE)).toBe(true);
    },
  );

  it('does not wait for an agent whose turn ended or that works in a copy', async () => {
    const restore = vi.fn(() => RESTORED);
    stubStoryInvoke({ worktree_restore_file: restore });
    work({ kind: 'implementer' });
    useAppStore.setState({
      agentTurnState: { [agentId]: { kind: 'idle', lastActivityAt: AT } },
    });
    expect(await useAppStore.getState().restoreMountFile(RESTORE)).toBe(true);

    work({ kind: 'resolver' });
    useAppStore.setState({
      agentTurnState: {},
      sessionResolveAttempts: {
        [sessionId]: [IN_A_COPY],
      },
    });
    expect(await useAppStore.getState().restoreMountFile(RESTORE)).toBe(true);
    expect(restore).toHaveBeenCalledTimes(2);
  });
});

describe('a folder that moved since the page was read', () => {
  it.each([
    ['branchMoved', 'The folder is on another branch or commit now. Nothing was restored.'],
    ['midOperation', 'A merge or a rebase is open in this folder. Finish it first.'],
    [
      'folderReplaced',
      'A link or a file stands where the folder of this file was. Nothing was restored.',
    ],
  ])('restores nothing on %s and says why', async (kind, expected) => {
    const restore = vi.fn(() => ({ kind: 'done', outcome: { kind } }));
    stubStoryInvoke({ worktree_restore_file: restore });

    await expect(useAppStore.getState().restoreMountFile(RESTORE)).rejects.toThrow(expected);

    expect(restore).toHaveBeenCalledWith({
      args: {
        worktreePath: '/repo/payments-api',
        branch: 'hl/retry-cap',
        head: '7c41e0a',
        baseBranch: 'main',
        path: 'pnpm-lock.yaml',
      },
    });
    expect(useAppStore.getState().undoStack).toEqual([]);
  });
});
