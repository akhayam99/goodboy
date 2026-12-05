// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ProjectId, SessionProjectMount, WorktreeStatus } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import { mockSceneIpc } from '../../../app/components/MockScene/scenes/mockSceneIpc';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../store/storyHarness';
import { resetWorktreeStatusCache } from '../../../store/runtime/worktreeStatuses/cache';
import type { HistoryRun } from '../../../store/slices/history/types';
import { clearSceneInvoke, sceneInvoke } from '../../../test/sceneInvoke';
import { A_REBASE_MOUNT_ID, A_REBASE_SESSION_ID, aRebaseRun } from '../testing/aRebaseRun';
import { brandedId } from '../testing/brandedId';
import { JobBanner } from './index';

const PROJECT_ID = brandedId<ProjectId>({ value: 'project-payments-api' });
const WORKTREE = '/w/payments-api';
const BRANCH = 'hl/ledger-export';
const STASH_SHA = 'a'.repeat(40);

const IDENTITY = { worktreePath: WORKTREE, branch: BRANCH, projectId: PROJECT_ID };

const MOUNT: SessionProjectMount = {
  mountId: A_REBASE_MOUNT_ID,
  sessionId: A_REBASE_SESSION_ID,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: WORKTREE,
  lastWorktreePath: null,
  repoRoot: '/repos/payments-api',
  branch: BRANCH,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

const STATUS: WorktreeStatus = {
  branch: BRANCH,
  head: 'old-head',
  headSubject: 'Acme ledger export',
  upstream: null,
  upstreamDistance: { kind: 'unknown', reason: 'no-upstream' },
  mainDistance: { kind: 'known', ahead: 7, behind: 4 },
  workingTree: { kind: 'known', staged: 4, unstaged: 5, untracked: 2, unmerged: 0, changed: 11 },
  inProgress: null,
};

type Applied = {
  readonly command: string;
  readonly args: unknown;
};

const applied: Array<Applied> = [];

type ApplyArgsParams = {
  readonly payload: unknown;
};

const applyArgsOf = ({ payload }: ApplyArgsParams): Record<string, unknown> => {
  if (typeof payload !== 'object' || payload === null || !('args' in payload)) {
    return {};
  }
  const { args } = payload;
  return typeof args === 'object' && args !== null ? { ...args } : {};
};

type ApplyOutcomeParams = {
  readonly isSetAside: boolean;
  readonly payload: unknown;
};

const outcomeOf = ({ isSetAside, payload }: ApplyOutcomeParams): unknown => {
  const { forgetStash } = applyArgsOf({ payload });
  if (typeof forgetStash === 'string') {
    return { kind: 'forgotten', stash: forgetStash };
  }
  return isSetAside
    ? { kind: 'files-restored', stash: STASH_SHA }
    : {
        kind: 'moved',
        head: 'new-head',
        backupRef: 'refs/goodboy/backup/hl-ledger-export/1',
        carriedCount: 0,
      };
};

let useAppStore: Awaited<ReturnType<typeof importStore>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  resetWorktreeStatusCache();
  applied.length = 0;
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

type ShowParams = {
  readonly phase: HistoryRun['phase'];
  readonly isSetAside?: boolean;
};

const show = async ({ phase, isSetAside = false }: ShowParams) => {
  mockSceneIpc((command, payload) => {
    if (command === 'worktree_status') {
      return STATUS;
    }
    if (command === 'history_remote_lease') {
      return { kind: 'absent' };
    }
    if (command === 'history_plan_apply') {
      applied.push({ command, args: applyArgsOf({ payload }) });
      return outcomeOf({ isSetAside, payload });
    }
    return null;
  });
  const run = aRebaseRun({
    phase,
    commitCount: 7,
    identity: IDENTITY,
    backupRef: phase === 'applied' ? 'refs/goodboy/backup/hl-ledger-export/1' : null,
    carriedCount: phase === 'applied' ? 11 : 0,
    dirtyChoice: { dirtyCount: 11, files: ['ledger.ts', 'batch.ts', 'webhook.ts', 'retries.ts'] },
    pendingMove: {
      kind: 'apply',
      input: {
        sessionId: A_REBASE_SESSION_ID,
        mountId: A_REBASE_MOUNT_ID,
        origin: 'rebase',
        planId: null,
        newHead: 'new-head',
        expectedHead: 'old-head',
        map: [],
        shouldPush: false,
        byAgent: false,
        identity: IDENTITY,
      },
    },
    savedStash: {
      sha: STASH_SHA,
      identity: IDENTITY,
      expectedHead: 'old-head',
      files: ['ledger.ts', 'webhook.ts'],
    },
  });
  useAppStore.setState({
    sessions: [aSession({ id: A_REBASE_SESSION_ID })],
    projects: [aProject({ id: PROJECT_ID, name: 'payments-api', baseBranch: 'main' })],
    sessionProjectMounts: { [A_REBASE_SESSION_ID]: [MOUNT] },
    historyRuns: { [A_REBASE_MOUNT_ID]: run },
  });
  render(<JobBanner sessionId={A_REBASE_SESSION_ID} worktreePath={WORKTREE} />);
  await act(() => new Promise<void>((done) => window.setTimeout(done, 400)));
};

const forgetSaved = async (): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name: 'Forget saved files' }));
  const confirm = await screen.findByRole('dialog');
  expect(confirm.textContent).toContain('They stay in the stash');
  expect(applied).toHaveLength(0);
  fireEvent.click(within(confirm).getByRole('button', { name: 'Forget saved files' }));
};

describe('the job banner when the tree is dirty', () => {
  it('asks once, then stashes and rebases', async () => {
    await show({ phase: 'choosing' });

    screen.getByRole('button', { name: 'Cancel' });
    expect(applied).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Stash and rebase' }));

    await screen.findByText('Rebased on main');
    expect(applied).toHaveLength(1);
    expect(applied[0]?.args).toMatchObject({ newHead: 'new-head', stash: true });
    expect(screen.queryByRole('button', { name: 'Stash and rebase' })).toBeNull();
  });

  it('cancels without moving the branch', async () => {
    await show({ phase: 'choosing' });

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('region', { name: 'Rebase job' })).toBeNull());
    expect(applied).toHaveLength(0);
  });

  it('keeps conflicts saved and offers the exact stash command', async () => {
    await show({ phase: 'restore-conflict' });

    await screen.findByText('Rebased on main, but 2 of your files conflict');
    screen.getByRole('button', { name: 'Copy the stash command' });
    screen.getByRole('button', { name: 'Open in Terminal' });
  });

  it('forgets the saved files only after one confirm, and names the stash', async () => {
    await show({ phase: 'restore-conflict' });

    await forgetSaved();

    await waitFor(() => expect(applied).toHaveLength(1));
    expect(applied[0]?.args).toMatchObject({ forgetStash: STASH_SHA, expectedHead: 'old-head' });
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Rebase job' })).toBeNull());
  });

  it('brings the set-aside files back after an interrupted move', async () => {
    await show({ phase: 'set-aside', isSetAside: true });

    fireEvent.click(await screen.findByRole('button', { name: 'Restore stashed files' }));

    await waitFor(() => expect(screen.queryByRole('region', { name: 'Rebase job' })).toBeNull());
    expect(applied).toHaveLength(1);
    expect(applied[0]?.args).not.toHaveProperty('forgetStash');
    expect(screen.queryByText('Rebased on main')).toBeNull();
  });

  it('forgets set-aside files without bringing them back', async () => {
    await show({ phase: 'set-aside', isSetAside: true });

    await forgetSaved();

    await waitFor(() => expect(applied).toHaveLength(1));
    expect(applied[0]?.args).toMatchObject({ forgetStash: STASH_SHA });
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Rebase job' })).toBeNull());
    expect(screen.queryByText('Rebased on main')).toBeNull();
  });
});
