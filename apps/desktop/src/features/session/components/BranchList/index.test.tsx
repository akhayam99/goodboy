// @vitest-environment happy-dom
vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 18, 10, 31, 0));
});

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId } from '@goodboy/types';
import type { IsoDateTime, MountCleanupProposal } from '@goodboy/types';
import type { ReportErrorsParams } from '../../../../store/slices/notifications/reportErrors';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { sceneInvoke, clearSceneInvoke } from '../../../../test/sceneInvoke';
import { resetWorktreeStatusCache } from '../../../../store/runtime/worktreeStatuses/cache';
import userEvent from '@testing-library/user-event';
import { branchTabPlaceOf } from '../../../branch/branchTabPlaceOf';
import { at } from '../../../workspace/testing/sessionColumn';
import { sessionMountViews } from '../../../../store/slices/project-mounts/mountRowModel';
import { NAMES } from '../../../../shared/utils/names';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import {
  COLUMN_SESSION_ID,
  seedCentralColumn,
} from '../../../../app/components/MockScene/scenes/u26/centralColumnSeed';

let useAppStore: Awaited<ReturnType<typeof importStore>>;
let SessionOverviewPane: typeof import('../SessionOverviewPane').SessionOverviewPane;
let registerMockFixtures: typeof import('../../../../shared/lib/mockFixtures').registerMockFixtures;

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
  ({ SessionOverviewPane } = await import('../SessionOverviewPane'));
  ({ registerMockFixtures } = await import('../../../../shared/lib/mockFixtures'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  window.localStorage.clear();
  await resetStoryStore();
  resetWorktreeStatusCache();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(cleanup);

afterAll(() => {
  vi.useRealTimers();
});

const mountedSession = () => {
  const session = useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === COLUMN_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  return session;
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

type StateParams = {
  readonly state: 'merged' | 'closed' | 'open';
};

const setRequestState = ({ state }: StateParams) => {
  act(() => {
    useAppStore.setState((store) => ({
      sessionGithub: Object.fromEntries(
        Object.entries(store.sessionGithub).map(([id, github]) => [
          id,
          github.pr === null ? github : { ...github, pr: { ...github.pr, state } },
        ]),
      ),
      mountGithub: Object.fromEntries(
        Object.entries(store.mountGithub).map(([id, github]) => [
          id,
          {
            ...github,
            pr: github.pr === null ? null : { ...github.pr, state },
            prs: github.prs.map((pr) => ({ ...pr, state })),
          },
        ]),
      ),
      mountRequests: Object.fromEntries(
        Object.entries(store.mountRequests).map(([id, request]) => [
          id,
          request.kind === 'gitlab' && request.mr !== null
            ? {
                ...request,
                mr: { ...request.mr, state },
                mrs: request.mrs.map((mr) => ({ ...mr, state })),
              }
            : request,
        ]),
      ),
    }));
  });
};

const element = () => (
  <ToastProvider>
    <ObjectMenuProvider>
      <SessionOverviewPane session={mountedSession()} />
    </ObjectMenuProvider>
  </ToastProvider>
);

const show = async () => {
  const view = render(element());
  await settle();
  return view;
};

type RowParams = {
  readonly branch: string;
};

const rowOf = ({ branch }: RowParams): HTMLElement => {
  const row = screen
    .getByRole('button', { name: new RegExp(`^${branch}, `) })
    .closest<HTMLElement>('[data-branch-row]');
  if (row === null) {
    throw new Error('The branch must sit in a row.');
  }
  return row;
};

const mainOf = ({ branch }: RowParams): HTMLElement =>
  within(rowOf({ branch })).getByRole('button', { name: new RegExp(`^${branch}, `) });

const stateOf = ({ branch }: RowParams): string =>
  rowOf({ branch }).querySelector('[data-branch-state]')?.textContent ?? '';

const TENANT = 'hl/tenant-limits';

const LEDGER = 'hl/ledger-limits';

const mountIdOf = ({ branch }: RowParams): string => {
  const mount = (useAppStore.getState().sessionProjectMounts[COLUMN_SESSION_ID] ?? []).find(
    (candidate) => candidate.branch === branch,
  );
  if (mount === undefined) {
    throw new Error('The seed must mount the branch.');
  }
  return mount.mountId;
};

type ProposalsParams = {
  readonly sizeBytes: number | null;
};

const proposalsOf = ({ sizeBytes }: ProposalsParams): ReadonlyArray<MountCleanupProposal> =>
  (useAppStore.getState().sessionProjectMounts[COLUMN_SESSION_ID] ?? []).map((mount, index) => ({
    requestId: `request-${index}`,
    sessionId: COLUMN_SESSION_ID,
    mountId: mount.mountId,
    projectId: null,
    reason: 'merge_cleanup',
    repoRoot: '/repo',
    worktreePath: mount.worktreePath,
    branch: mount.branch,
    sizeBytes,
    request: null,
    createdAt: brandId<IsoDateTime>({ value: '2026-10-18T10:00:00.000Z' }),
  }));

const deleteAll = (): HTMLElement =>
  screen.getByRole('button', { name: /^Delete \d+ merged branches/ });

const branches = (): HTMLElement => screen.getByRole('region', { name: 'Branches' });

const nextSection = (): HTMLElement => screen.getByRole('region', { name: 'Next' });

describe('the branches on the Overview', () => {
  it('is one list with a row per branch, the project in its own column', async () => {
    seedCentralColumn({ kind: 'branches' });
    await show();

    expect(within(branches()).getAllByRole('list')).toHaveLength(1);
    expect(rowOf({ branch: TENANT }).textContent).toContain('payments-api');
    expect(rowOf({ branch: LEDGER }).textContent).toContain('ledger-core');
    expect(branches().querySelector('.bg-subtle, .bg-nested')).toBeNull();
  });

  it('reads the whole row to a screen reader, state and numbers included', async () => {
    seedCentralColumn({ kind: 'branches' });
    await show();

    await waitFor(() =>
      expect(mainOf({ branch: TENANT }).getAttribute('aria-label')).toMatch(
        /^hl\/tenant-limits, payments-api, #309, 1 check failed/,
      ),
    );
  });

  it('keeps the state of the pull request on a branch that asks or runs, which the page tells above', async () => {
    seedCentralColumn({ kind: 'branches' });
    await show();

    await waitFor(() =>
      expect(stateOf({ branch: TENANT })).toBe('#309 · 1 check failed · 6 behind main'),
    );
    for (const word of [NAMES.asksYou, NAMES.running, NAMES.waitingForPermission]) {
      expect(branches().textContent).not.toContain(word);
    }
    const needsYou = screen.getByRole('region', { name: 'Needs you' });
    expect(needsYou.querySelector('[data-needs-you-question]')).not.toBeNull();
  });

  it('holds no step of its own: the steps stay in Next', async () => {
    seedCentralColumn({ kind: 'branches' });
    act(() => {
      useAppStore.setState({ sessionOpenQuestions: {} });
    });
    await show();

    expect(
      within(nextSection())
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toContain('Rebase');
    expect(within(branches()).queryByRole('button', { name: /Rebase|Open check/ })).toBeNull();
  });

  it('opens the tab that holds the trouble, and the pull request of a branch with none', async () => {
    seedCentralColumn({ kind: 'branches' });
    const navigate = vi.fn();
    act(() => {
      useAppStore.setState({ navigate });
    });
    await show();
    const before = useAppStore.getState().drawer;

    fireEvent.click(mainOf({ branch: TENANT }));
    fireEvent.click(mainOf({ branch: LEDGER }));

    expect(navigate.mock.calls).toEqual([
      [
        {
          to: branchTabPlaceOf({
            sessionId: COLUMN_SESSION_ID,
            mountId: mountIdOf({ branch: TENANT }),
            tab: 'checks',
          }),
        },
      ],
      [
        {
          to: branchTabPlaceOf({
            sessionId: COLUMN_SESSION_ID,
            mountId: mountIdOf({ branch: LEDGER }),
            tab: 'pr',
          }),
        },
      ],
    ]);
    expect(useAppStore.getState().drawer).toBe(before);
  });

  it('opens the changes only from the diff stat and the overview from the rest of the row', async () => {
    seedCentralColumn({ kind: 'branches' });
    registerMockFixtures({
      readers: {
        mountDiffStat: () => ({ additions: 5, deletions: 0 }),
        artifactProvenance: () => null,
      },
    });
    const navigate = vi.fn();
    act(() => {
      useAppStore.setState((store) => ({
        navigate,
        sessionPhaseRuns: {
          ...store.sessionPhaseRuns,
          [COLUMN_SESSION_ID]: (store.sessionPhaseRuns[COLUMN_SESSION_ID] ?? []).map((agent) => ({
            ...agent,
            status: 'completed' as const,
          })),
        },
        sessionWorktreeRecords: {
          ...store.sessionWorktreeRecords,
          [COLUMN_SESSION_ID]: (store.sessionProjectMounts[COLUMN_SESSION_ID] ?? []).map(
            (mount, index) => ({
              id: mount.mountId,
              sessionId: COLUMN_SESSION_ID,
              worktreePath: mount.worktreePath,
              branch: mount.branch,
              parallelIndex: index,
              projectId: mount.projectId,
              mountName: mount.mountName,
              repoSlug: 'harborline/payments-api',
              createdAt: 1,
            }),
          ),
        },
      }));
    });
    await show();
    const mountId = mountIdOf({ branch: TENANT });
    const diff = await within(rowOf({ branch: TENANT })).findByRole('button', {
      name: `Open ${TENANT} in Changes`,
    });
    expect(diff.getAttribute('aria-description')).toBe('5 added, 0 removed');
    fireEvent.click(diff);

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenLastCalledWith({
      to: branchTabPlaceOf({ sessionId: COLUMN_SESSION_ID, mountId, tab: 'files' }),
    });

    fireEvent.click(mainOf({ branch: LEDGER }));

    expect(navigate).toHaveBeenCalledTimes(2);
    expect(navigate).toHaveBeenLastCalledWith({
      to: branchTabPlaceOf({
        sessionId: COLUMN_SESSION_ID,
        mountId: mountIdOf({ branch: LEDGER }),
        tab: 'pr',
      }),
    });
    registerMockFixtures({
      readers: { mountDiffStat: () => null, artifactProvenance: () => null },
    });
  });

  it('moves between the rows with the arrows and opens one with Enter', async () => {
    seedCentralColumn({ kind: 'branches' });
    const navigate = vi.fn();
    act(() => {
      useAppStore.setState({ navigate });
    });
    await show();
    const user = userEvent.setup();

    act(() => {
      mainOf({ branch: TENANT }).focus();
    });
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(mainOf({ branch: LEDGER }));
    await user.keyboard('{Enter}');

    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('says Merged or Closed once the request is, and takes a reopened one back', async () => {
    seedCentralColumn({ kind: 'branches' });
    await show();

    setRequestState({ state: 'merged' });
    await settle();
    expect(stateOf({ branch: TENANT })).toBe('#309 · Merged');

    setRequestState({ state: 'closed' });
    await settle();
    expect(stateOf({ branch: TENANT })).toBe('#309 · Closed');

    setRequestState({ state: 'open' });
    await settle();
    expect(stateOf({ branch: TENANT })).not.toContain('Closed');
  });

  it('keeps a deleted branch as one settled row with its pull request linking out', async () => {
    seedCentralColumn({ kind: 'branches' });
    await show();
    const mountId = mountIdOf({ branch: TENANT });
    const github = Object.values(useAppStore.getState().mountGithub).find(
      (candidate) => candidate.mountId === mountId,
    );
    const number = github?.pr?.number ?? 0;

    act(() => {
      useAppStore.setState((store) => ({
        sessionMounts: {
          ...store.sessionMounts,
          [COLUMN_SESSION_ID]: sessionMountViews({
            state: store,
            sessionId: COLUMN_SESSION_ID,
          }).map((view) =>
            view.id === mountId
              ? { ...view, isAttached: false, worktreePath: null, diskState: 'removed' as const }
              : view,
          ),
        },
        sessionProjectMounts: {
          ...store.sessionProjectMounts,
          [COLUMN_SESSION_ID]: (store.sessionProjectMounts[COLUMN_SESSION_ID] ?? []).filter(
            (mount) => mount.mountId !== mountId,
          ),
        },
        mountGithub: Object.fromEntries(
          Object.entries(store.mountGithub).filter(([id]) => id !== mountId),
        ),
        mountPrLinks: {
          [mountId]: {
            id: 'link-tenant',
            mountId: brandId({ value: mountId }),
            provider: 'github',
            host: 'github.com',
            repoSlug: 'harborline/payments-api',
            prNumber: number,
            headBranch: TENANT,
            baseBranch: 'main',
            url: `https://github.com/harborline/payments-api/pull/${number}`,
            state: 'merged',
            snapshot: null,
            mergedAt: at('2026-10-17T09:00:00.000Z'),
            lastObservedAt: at('2026-10-17T09:00:00.000Z'),
            createdAt: at('2026-10-16T09:00:00.000Z'),
            updatedAt: at('2026-10-17T09:00:00.000Z'),
          },
        },
      }));
    });
    await settle();

    expect(stateOf({ branch: TENANT })).toBe(`#${number} · Merged`);
    within(rowOf({ branch: TENANT })).getByRole('link', { name: `Open #${number}` });
  });

  it('names each branch before the delete acts, deletes each, and offers one Undo', async () => {
    seedCentralColumn({ kind: 'branches' });
    setRequestState({ state: 'merged' });
    const runAfterMergeCleanup = vi.fn();
    runAfterMergeCleanup.mockImplementation(async ({ mountId }) => ({
      kind: 'deleted',
      deleted: { id: `deleted-${String(mountId)}` },
    }));
    const settleMountCleanup = vi.fn(async () => undefined);
    const undoable = vi.fn(() => 'undo-1');
    const proposals = proposalsOf({ sizeBytes: 1024 });
    act(() => {
      useAppStore.setState({
        mountCleanupProposals: { [COLUMN_SESSION_ID]: proposals },
        loadMountCleanupProposals: async () => proposals,
        runAfterMergeCleanup,
        settleMountCleanup,
        undoable,
      });
    });
    await show();

    fireEvent.click(deleteAll());

    const merged = proposals;
    expect(merged).toHaveLength(2);
    for (const proposal of merged) {
      expect(document.body.textContent).toContain(proposal.branch);
    }
    await act(async () => {
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Delete folders and branches',
        }),
      );
      await Promise.resolve();
    });
    await waitFor(() => expect(runAfterMergeCleanup).toHaveBeenCalledTimes(merged.length));
    expect(runAfterMergeCleanup).toHaveBeenCalledWith(
      expect.objectContaining({ isRequested: true, expectedBranch: merged[0]?.branch }),
    );
    await waitFor(() => expect(undoable).toHaveBeenCalledTimes(1));
    expect(settleMountCleanup).toHaveBeenCalledTimes(merged.length);
  });

  it('logs failed deletes as one row with one Retry, and leaves the board as it was', async () => {
    seedCentralColumn({ kind: 'branches' });
    setRequestState({ state: 'merged' });
    const runAfterMergeCleanup = vi.fn(async () => {
      throw new Error('The folder is in use.');
    });
    const reportErrors = vi.fn(async (_params: ReportErrorsParams) => undefined);
    const undoable = vi.fn(() => 'undo-1');
    const proposals = proposalsOf({ sizeBytes: null });
    act(() => {
      useAppStore.setState({
        mountCleanupProposals: { [COLUMN_SESSION_ID]: proposals },
        loadMountCleanupProposals: async () => proposals,
        runAfterMergeCleanup,
        reportErrors,
        undoable,
      });
    });
    await show();

    fireEvent.click(deleteAll());
    await act(async () => {
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Delete folders and branches',
        }),
      );
      await Promise.resolve();
    });

    await waitFor(() => expect(reportErrors).toHaveBeenCalledTimes(1));
    const reported = reportErrors.mock.calls[0]?.[0];
    const count = reported?.failures.length ?? 0;
    expect(count).toBeGreaterThan(0);
    expect(reported?.groupTitleOf({ count: 2 })).toBe("Couldn't delete 2 local branches");
    expect(reported?.failures[0]?.title).toMatch(/^Couldn't delete the local branch /);
    expect(undoable).not.toHaveBeenCalled();
    expect(screen.queryByText('The folder is in use.')).toBeNull();
    deleteAll();

    runAfterMergeCleanup.mockClear();
    await act(async () => {
      expect(await reported?.retry?.()).toBe(false);
    });
    expect(runAfterMergeCleanup).toHaveBeenCalledTimes(count);
  });

  it('offers the delete of one merged branch in the same place, by its number', async () => {
    seedCentralColumn({ kind: 'branches' });
    setRequestState({ state: 'merged' });
    const proposals = proposalsOf({ sizeBytes: null }).slice(0, 1);
    act(() => {
      useAppStore.setState({
        mountCleanupProposals: { [COLUMN_SESSION_ID]: proposals },
        loadMountCleanupProposals: async () => proposals,
      });
    });
    await show();

    fireEvent.click(screen.getByRole('button', { name: 'Delete 1 merged branch' }));

    const ask = within(screen.getByRole('dialog'));
    ask.getByText('Delete folder and branch?');
    ask.getByRole('button', { name: 'Delete folder and branch' });
  });
});
