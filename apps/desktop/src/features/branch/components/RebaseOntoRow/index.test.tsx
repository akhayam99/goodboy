// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../worktree/worktree', async () => {
  const actual = await vi.importActual<typeof import('../../../worktree/worktree')>(
    '../../../worktree/worktree',
  );
  return {
    ...actual,
    listBranchNames: vi.fn(async () => ['feat/export', 'main', 'release/2.4']),
  };
});

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { mountRunKeyOf } from '../../../actions/mountRunKeyOf';
import { RebaseOntoRow } from '.';

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger-export' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments-api' });

const PROJECT_ID = brandId<ProjectId>({ value: 'project-payments-api' });

let store: StoryStore;
const rebaseBranch = vi.fn(async (_params: unknown) => 'rebased' as const);
const onDone = vi.fn();

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  rebaseBranch.mockClear();
  onDone.mockClear();
  store.setState({ sessions: [aSession({ id: SESSION_ID })], rebaseBranch });
});

afterEach(cleanup);

const renderRow = () =>
  render(
    <RebaseOntoRow
      sessionId={SESSION_ID}
      mountId={MOUNT_ID}
      repoPath="/repos/payments-api"
      ownBranch="feat/export"
      onDone={onDone}
    />,
  );

describe('RebaseOntoRow', () => {
  it('picks a branch, confirms, and rebases onto that branch', async () => {
    renderRow();

    fireEvent.click(await screen.findByRole('combobox', { name: 'Rebase on another branch' }));
    expect(screen.queryByRole('option', { name: /feat\/export/ })).toBeNull();
    fireEvent.click(await screen.findByRole('option', { name: /release\/2\.4/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Rebase on release/2.4' }));
    const dialog = screen.getByRole('dialog', { name: 'Rebase onto release/2.4?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Rebase' }));

    await waitFor(() =>
      expect(rebaseBranch).toHaveBeenCalledWith({
        sessionId: SESSION_ID,
        mountId: MOUNT_ID,
        ontoBranch: 'release/2.4',
      }),
    );
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('starts on the base of the branch, so the usual rebase needs no pick', async () => {
    store.setState({
      projects: [aProject({ id: PROJECT_ID, baseBranch: 'main' })],
      sessionProjectMounts: {
        [SESSION_ID]: [
          {
            mountId: MOUNT_ID,
            sessionId: SESSION_ID,
            projectId: PROJECT_ID,
            mountName: 'payments-api',
            worktreePath: '/worktrees/payments-api',
            lastWorktreePath: null,
            repoRoot: '/repos/payments-api',
            branch: 'feat/export',
            baseBranch: null,
            parallelIndex: 0,
            isAttached: true,
            diskState: 'present',
            revision: 1,
          },
        ],
      },
    });
    renderRow();

    fireEvent.click(await screen.findByRole('button', { name: 'Rebase on main' }));
    screen.getByRole('dialog', { name: 'Rebase onto main?' });
    expect(rebaseBranch).not.toHaveBeenCalled();
  });

  it('starts nothing before a branch is picked', async () => {
    renderRow();

    await screen.findByRole('combobox', { name: 'Rebase on another branch' });
    expect(screen.queryByRole('button', { name: /^Rebase on / })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(rebaseBranch).not.toHaveBeenCalled();
  });

  it('keeps the picker open with the reason while a push holds the mount', async () => {
    let finishPush: () => void = () => undefined;
    const push = store.getState().runAction({
      key: mountRunKeyOf({ sessionId: SESSION_ID, mountId: MOUNT_ID }),
      sessionId: SESSION_ID,
      actionId: 'diff.push',
      choice: null,
      word: 'Pushing',
      task: () =>
        new Promise<null>((resolve) => {
          finishPush = () => resolve(null);
        }),
    });
    renderRow();

    fireEvent.click(await screen.findByRole('combobox', { name: 'Rebase on another branch' }));
    fireEvent.click(await screen.findByRole('option', { name: /release\/2\.4/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Rebase on release/2.4' }));
    const dialog = screen.getByRole('dialog', { name: 'Rebase onto release/2.4?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Rebase' }));

    expect(await screen.findByText('Another action is running here.')).toBeTruthy();
    expect(rebaseBranch).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    screen.getByRole('button', { name: 'Rebase on release/2.4' });

    finishPush();
    await push;
  });

  it('holds the mount key while the rebase runs, so a push waits', async () => {
    let finishRebase: () => void = () => undefined;
    rebaseBranch.mockImplementationOnce(
      () =>
        new Promise<'rebased'>((resolve) => {
          finishRebase = () => resolve('rebased');
        }),
    );
    renderRow();

    fireEvent.click(await screen.findByRole('combobox', { name: 'Rebase on another branch' }));
    fireEvent.click(await screen.findByRole('option', { name: /release\/2\.4/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Rebase on release/2.4' }));
    const dialog = screen.getByRole('dialog', { name: 'Rebase onto release/2.4?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Rebase' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));

    const pushStatus = await store.getState().runAction({
      key: mountRunKeyOf({ sessionId: SESSION_ID, mountId: MOUNT_ID }),
      sessionId: SESSION_ID,
      actionId: 'diff.push',
      choice: null,
      word: 'Pushing',
      task: async () => null,
    });
    expect(pushStatus).toBe('busy');

    finishRebase();
  });
});
