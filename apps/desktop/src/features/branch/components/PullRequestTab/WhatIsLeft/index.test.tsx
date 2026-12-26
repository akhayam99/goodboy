// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import type { ComponentProps } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type IsoDateTime, type ProjectId } from '@goodboy/types';
import { SESSION } from '../../../../../app/components/MockScene/scenes/resolveSeed';
import { PrPageScene } from '../../../../../app/components/MockScene/scenes/u23/PrPageScene';
import {
  prPageGhStdout,
  prPageHandlers,
  type PrPageVariant,
} from '../../../../../app/components/MockScene/scenes/u23/prPageSeed';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { Trash2 } from '@goodboy/ui/icons';
import { FolderRow } from './FolderRow';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type StoreState = ReturnType<StoryStore['getState']>;

type AnswerParams = {
  readonly behind: number;
  readonly unpushed?: number;
};

const answerWith = ({ behind, unpushed = 0 }: AnswerParams): void => {
  const handlers = prPageHandlers({ behind, unpushed });
  stubStoryInvoke({
    monitor_watched_ports: [],
    monitor_snapshot: null,
    process_ledger_list: [],
    worktree_remote_url: 'https://github.com/harborline/payments-api.git',
    worktree_diff_files: [],
    worktree_changed_files: null,
    history_graph: null,
    history_plan_predict: null,
    worktree_directory_size: {
      path: '/w',
      sizeBytes: 412 * 1024 * 1024,
      isPartial: false,
      exists: true,
    },
    ...handlers,
    gh_run: (args: unknown) => ({
      stdout: prPageGhStdout({ payload: args }),
      stderr: '',
      exitCode: 0,
    }),
  });
};

type Stubs = {
  readonly runAfterMergeCleanup: ReturnType<typeof vi.fn<StoreState['runAfterMergeCleanup']>>;
  readonly restoreDeletedBranch: ReturnType<typeof vi.fn<StoreState['restoreDeletedBranch']>>;
  readonly attachMount: ReturnType<typeof vi.fn<StoreState['attachMount']>>;
};

let stubs: Stubs;

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  answerWith({ behind: 0 });
  stubs = {
    runAfterMergeCleanup: vi.fn<StoreState['runAfterMergeCleanup']>(async () => ({
      kind: 'ask',
      keptBecause: 'Kept hl/fix-duplicate-credit: an agent works in its folder.',
    })),
    restoreDeletedBranch: vi.fn<StoreState['restoreDeletedBranch']>(async () => undefined),
    attachMount: vi.fn<StoreState['attachMount']>(async () => {
      const [view] = useAppStore.getState().sessionMounts[SESSION.id] ?? [];
      if (view === undefined) {
        throw new Error('no branch to bring back');
      }
      return { ...view, isAttached: true };
    }),
  };
});

afterEach(cleanup);

type ShowParams = {
  readonly variant: PrPageVariant;
};

const show = async ({ variant }: ShowParams) => {
  render(
    <ToastProvider>
      <PrPageScene variant={variant} />
    </ToastProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  act(() => {
    useAppStore.setState(stubs);
  });
};

const left = () => screen.findByRole('region', { name: 'What is left' });

const shownMount = () => {
  const mount = useAppStore.getState().sessionProjectMounts[SESSION.id]?.[0];
  if (mount === undefined) {
    throw new Error('the scene shows no branch');
  }
  return mount;
};

const DELETED_ID = 'deleted-credit';
const DELETED_AT = brandId<IsoDateTime>({ value: '2026-09-28T10:00:00.000Z' });

const detach = (): void => {
  const { mountId, projectId, branch, repoRoot, worktreePath, mountName } = shownMount();
  act(() => {
    useAppStore.setState((state) => ({
      diffMountPath: { ...state.diffMountPath, [SESSION.id]: worktreePath },
      sessionProjectMounts: {
        ...state.sessionProjectMounts,
        [SESSION.id]: (state.sessionProjectMounts[SESSION.id] ?? []).filter(
          (mount) => mount.mountId !== mountId,
        ),
      },
      sessionMounts: {
        ...state.sessionMounts,
        [SESSION.id]: [
          {
            id: mountId,
            sessionId: SESSION.id,
            projectId,
            worktreePath: null,
            lastWorktreePath: worktreePath,
            branch,
            baseBranch: 'main',
            parallelIndex: 0,
            mountName,
            repoSlug: null,
            repoRoot,
            isAttached: false,
            diskState: 'removed',
            revision: 2,
            createdAt: DELETED_AT,
            updatedAt: DELETED_AT,
          },
        ],
      },
      deletedBranches: {
        [SESSION.workspaceId]: [
          {
            id: DELETED_ID,
            workspaceId: SESSION.workspaceId,
            projectId,
            sessionId: SESSION.id,
            repoRoot,
            branch,
            sha: 'c9a2f5e',
            keepRef: 'refs/goodboy/deleted/credit',
            onOrigin: false,
            deletedAt: DELETED_AT,
            restoredAt: null,
          },
        ],
      },
    }));
  });
};

describe('what is left after a merge', () => {
  it('says the size and what goes, and deletes in one press with no question', async () => {
    await show({ variant: 'merged' });
    const block = await left();
    await within(block).findByText(/Installed packages and build output go too/);
    await within(block).findByText(/412 MB/);
    expect(document.querySelector('[data-branch-primary]')).toBeNull();

    fireEvent.click(within(block).getByRole('button', { name: 'Delete folder and branch' }));

    await waitFor(() => expect(stubs.runAfterMergeCleanup).toHaveBeenCalledTimes(1));
    expect(stubs.runAfterMergeCleanup.mock.calls[0]?.[0]).toMatchObject({
      sessionId: SESSION.id,
      mountId: shownMount().mountId,
      expectedBranch: shownMount().branch,
      isRequested: true,
    });
  });

  it('never shows the size of another folder of the session', async () => {
    stubStoryInvoke({
      worktree_directory_size: (args: unknown) => {
        const isFirst = JSON.stringify(args).includes('/w/ledger-core');
        return {
          path: '/w',
          sizeBytes: isFirst ? 412 * 1024 * 1024 : 7,
          isPartial: !isFirst,
          exists: true,
        };
      },
    });
    const onSize = vi.fn();
    const row = {
      action: {
        source: 'diff',
        actionId: 'diff.removeWorktree',
        icon: Trash2,
        label: 'Delete',
        blockedReason: null,
        pendingLabel: null,
        isBusy: false,
        note: null,
        isExpanded: null,
      },
      controls: { press: () => undefined, controlsOf: () => null, rebaseWork: null },
      isOriginGoing: false,
      onSize,
    } satisfies Omit<ComponentProps<typeof FolderRow>, 'worktreePath'>;
    const { rerender } = render(<FolderRow {...row} worktreePath="/w/ledger-core" />);
    await screen.findByText(/412 MB/);
    rerender(<FolderRow {...row} worktreePath="/w/notify-relay" />);

    expect(screen.queryByText(/412 MB/)).toBeNull();
    await act(async () => undefined);
    expect(screen.queryByText(/412 MB/)).toBeNull();
    expect(onSize).toHaveBeenCalledTimes(1);
    expect(onSize).toHaveBeenCalledWith({ path: '/w/ledger-core', bytes: 412 * 1024 * 1024 });
  });

  it('never blames the after-merge setting for a press of the person', async () => {
    await show({ variant: 'merged' });
    stubs.runAfterMergeCleanup.mockImplementation(async () => {
      detach();
      const deleted = Object.values(useAppStore.getState().deletedBranches).flat()[0];
      if (deleted === undefined) {
        throw new Error('nothing was deleted');
      }
      return { kind: 'deleted', deleted };
    });
    fireEvent.click(
      await within(await left()).findByRole('button', { name: 'Delete folder and branch' }),
    );

    const line = await screen.findByText(/^Deleted the folder and/);
    expect(line.textContent).not.toContain('after-merge setting');
  });

  it('keeps everything and says why when an agent works there', async () => {
    await show({ variant: 'merged' });
    const block = await left();

    fireEvent.click(await within(block).findByRole('button', { name: 'Delete folder and branch' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'an agent works in its folder',
    );
    expect(
      within(block).getByRole<HTMLButtonElement>('button', { name: 'Delete folder and branch' })
        .disabled,
    ).toBe(false);
    expect(useAppStore.getState().undoStack).toEqual([]);
  });

  it('stays on the branch once its folder is gone, and Undo brings both back', async () => {
    await show({ variant: 'merged' });
    await left();
    await screen.findByText(/412 MB/);
    const { mountId, branch } = shownMount();

    detach();

    const line = await screen.findByText(new RegExp(`Deleted the folder and ${branch}`));
    expect(line.textContent).toContain('Your after-merge setting does this');
    expect(line.textContent).toContain('free again.');
    fireEvent.click(within(await left()).getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(stubs.attachMount).toHaveBeenCalledWith({ sessionId: SESSION.id, mountId }),
    );
    expect(stubs.restoreDeletedBranch).toHaveBeenCalledWith({ id: DELETED_ID });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Undo brings back the branch of this project, not one with the same name in another', async () => {
    await show({ variant: 'merged' });
    await left();
    detach();
    act(() => {
      useAppStore.setState((state) => ({
        deletedBranches: Object.fromEntries(
          Object.entries(state.deletedBranches).map(([id, list]) => [
            id,
            [
              ...list.map((entry) => ({
                ...entry,
                id: 'deleted-elsewhere',
                projectId: brandId<ProjectId>({ value: 'project-notify-relay' }),
                repoRoot: '/work/notify-relay',
              })),
              ...list,
            ],
          ]),
        ),
      }));
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(stubs.restoreDeletedBranch).toHaveBeenCalledExactlyOnceWith({ id: DELETED_ID }),
    );
  });

  it('keeps the line and the reason when Undo fails', async () => {
    stubs.restoreDeletedBranch.mockRejectedValueOnce(new Error('the name is taken again'));
    await show({ variant: 'merged' });
    await left();
    detach();

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    expect((await screen.findByRole('alert')).textContent).toContain('the name is taken again');
    expect(stubs.attachMount).not.toHaveBeenCalled();
    screen.getByRole('button', { name: 'Undo' });
  });

  it('says what is back and what is not when the folder fails, and Retry makes the folder', async () => {
    await show({ variant: 'merged' });
    await left();
    detach();
    stubs.restoreDeletedBranch.mockImplementation(async () =>
      useAppStore.setState((state) => ({
        deletedBranches: Object.fromEntries(
          Object.entries(state.deletedBranches).map(([id, list]) => [
            id,
            list.map((entry) => ({ ...entry, restoredAt: DELETED_AT })),
          ]),
        ),
      })),
    );
    stubs.attachMount.mockRejectedValueOnce(new Error('the folder name is taken'));

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain("Couldn't make the folder");
    expect(alert.textContent).toContain('the folder name is taken');
    screen.getByText(/hl\/fix-duplicate-credit is back\. Its folder isn't on this Mac\./);
    expect(screen.queryByText('Nothing. This branch is done.')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(stubs.attachMount).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
