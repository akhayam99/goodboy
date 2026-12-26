// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(async () => null) }));
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { MountId, PullRequestState, WorktreeStatus } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { branchPlace, sessionPlace } from '../../../store/slices/navigation/place';
import { resetWorktreeStatusCache } from '../../../store/runtime/worktreeStatuses/cache';
import { ToastProvider } from '../../../shared/components/Toast';
import { worktreeStatusOf } from '../../../test/worktreeStatusOf';
import { STORAGE_KEYS } from '../../../shared/lib/storage-keys';
import {
  ledgerCore,
  mountGithubOf,
  mountOf,
  paymentsApi,
  seedColumn,
  sessionOf,
} from '../../../features/workspace/testing/sessionColumn';
import { ObjectMenuProvider } from '../../../features/actions/components/ObjectMenuProvider';
import { SessionContextCards } from '../SessionContextCards';

let useAppStore: StoryStore;

beforeAll(async () => {
  await import('../../../features/session/components/SessionOverviewPane/ProjectMountRows/MountProjectList');
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  localStorage.clear();
});

afterEach(cleanup);

const session = sessionOf({
  goal: 'Stop retried webhooks',
  lastOpenedAt: '2026-10-06T09:00:00.000Z',
});
const sessionId = session.id;
const mount = mountOf({ session, project: paymentsApi });

type SeedParams = {
  readonly status: WorktreeStatus;
};

const seed = ({ status }: SeedParams) => {
  seedColumn({
    store: useAppStore,
    sessions: [session],
    currentSessionId: sessionId,
    mounts: [[session, paymentsApi]],
  });
  useAppStore.setState({ sessionBranches: { [sessionId]: mount.branch } });
  stubStoryInvoke({
    worktree_status: () => status,
    worktree_remote_url: () => 'git@github.com:harborline/payments-api.git',
    detect_editors: () => [],
  });
};

const settle = async (): Promise<void> => {
  await act(async () => undefined);
};

const mountRail = async (): Promise<void> => {
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <SessionContextCards session={session} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  await settle();
};

const openWorktree = async (): Promise<void> => {
  act(() => {
    useAppStore
      .getState()
      .navigate({ to: branchPlace({ sessionId, mountPath: mount.worktreePath, tab: 'files' }) });
  });
  await settle();
};

const ledgerMount = mountOf({ session, project: ledgerCore });

const seedTwoProjects = ({ status }: SeedParams) => {
  seed({ status });
  useAppStore.setState({
    sessionProjectMounts: { [sessionId]: [mount, ledgerMount] },
    mountGithub: {
      [mount.mountId]: mountGithubOf({ mount, number: 418 }),
      [ledgerMount.mountId]: mountGithubOf({ mount: ledgerMount, number: 77 }),
    },
  });
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId }) });
};

type PatchParams = {
  readonly mountId: MountId;
  readonly patch: Partial<PullRequestState>;
};

const patchRequest = ({ mountId, patch }: PatchParams) => {
  const current = useAppStore.getState().mountGithub[mountId];
  if (current === undefined || current.pr === null) {
    throw new Error('the mount has no pull request');
  }
  useAppStore.setState((state) => ({
    mountGithub: {
      ...state.mountGithub,
      [mountId]: { ...current, pr: { ...current.pr, ...patch } },
    },
  }));
};

const projectRows = (name: string): HTMLElement =>
  screen.getByRole('list', { name: `${name} worktrees` });

const worktreeButton = (list: HTMLElement): HTMLElement => {
  const [first] = within(list).getAllByRole('button');
  if (first === undefined) {
    throw new Error('no worktree row');
  }
  return first;
};

const rowButton = (project: string, name: RegExp): HTMLElement =>
  within(projectRows(project)).getByRole('button', { name });

type ChangedParams = {
  readonly additions: number;
  readonly deletions: number;
};

const seedChangedFiles = ({ additions, deletions }: ChangedParams) => {
  useAppStore.setState({
    sessionWorktreeRecords: {
      [sessionId]: [
        {
          id: 'worktree-payments',
          sessionId,
          worktreePath: mount.worktreePath,
          branch: mount.branch,
          parallelIndex: 0,
          createdAt: 1,
        },
      ],
    },
  });
  stubStoryInvoke({
    worktree_status: () => worktreeStatusOf({}),
    worktree_remote_url: () => 'git@github.com:harborline/payments-api.git',
    detect_editors: () => [],
    worktree_changed_files: () => ({ paths: [], entries: [], additions, deletions, numstat: '' }),
  });
};

describe('the branch row inside the Projects card', () => {
  it('draws no page rows under a branch, with a pull request or without one', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    seedChangedFiles({ additions: 652, deletions: 99 });
    await openWorktree();
    await mountRail();

    expect(document.querySelector('[data-worktree-entries]')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Checks/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Commits/ })).toBeNull();
  });

  it('opens the branch page on the stored tab when its row is clicked', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    useAppStore.setState({ setSessionActiveMount: vi.fn(async () => undefined) });
    await mountRail();

    await act(async () => {
      fireEvent.click(rowButton('payments-api', /#418/));
    });

    expect(useAppStore.getState().activeLens[sessionId]).toBe('branch');
    expect(useAppStore.getState().diffMountPath[sessionId]).toBe(mount.worktreePath);
  });

  it('carries the failing count in the one chip of its row', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    await openWorktree();
    patchRequest({ mountId: mount.mountId, patch: { checks: 'failure' } });
    useAppStore.setState((state) => {
      const current = state.mountGithub[mount.mountId];
      if (current === undefined) {
        return {};
      }
      return {
        mountGithub: {
          ...state.mountGithub,
          [mount.mountId]: {
            ...current,
            detail: {
              prNumber: 418,
              comments: [],
              reviews: [],
              reviewRequests: [],
              checks: [
                { name: 'lint', conclusion: 'failure', detailsUrl: null, durationMs: null },
                { name: 'test', conclusion: 'success', detailsUrl: null, durationMs: null },
              ],
            },
          },
        },
      };
    });
    await mountRail();

    expect(
      within(worktreeButton(projectRows('payments-api'))).getByTestId('branch-row-chip')
        .textContent,
    ).toBe('1 check failed');
  });

  it('folds the card from its header, remembers it, and keeps a state dot on the folded header', async () => {
    seedTwoProjects({ status: worktreeStatusOf({ behind: 3 }) });
    await mountRail();
    const toggle = screen.getByRole('button', { name: 'Projects' });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(toggle);
    await settle();

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(localStorage.getItem(STORAGE_KEYS.sessionRailFoldedCards)).toBe('["projects"]');
    const card = toggle.closest<HTMLElement>('[data-level-card]');
    if (card === null) {
      throw new Error('the Projects toggle sits in no card');
    }
    await waitFor(() => expect(card.querySelector('[data-card-signal]')).not.toBeNull());
    within(card).getByRole('button', { name: 'Mount a project' });
  });
});

type FailParams = {
  readonly mountId: MountId;
  readonly prNumber: number;
};

const failChecks = ({ mountId, prNumber }: FailParams) => {
  patchRequest({ mountId, patch: { checks: 'failure' } });
  useAppStore.setState((state) => {
    const current = state.mountGithub[mountId];
    if (current === undefined) {
      return {};
    }
    return {
      mountGithub: {
        ...state.mountGithub,
        [mountId]: {
          ...current,
          detail: {
            prNumber,
            comments: [],
            reviews: [],
            reviewRequests: [],
            checks: [{ name: 'lint', conclusion: 'failure', detailsUrl: null, durationMs: null }],
          },
        },
      },
    };
  });
};

const projectToggle = (name: string): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`^${name}, \\d+ branch`) });

const prMarkOf = (name: string): Element | null =>
  worktreeButton(projectRows(name)).querySelector('[data-pr-state]');

describe('the Projects tree', () => {
  it('opens folders and never expands a branch row, even one that needs you', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    failChecks({ mountId: mount.mountId, prNumber: 418 });
    await mountRail();

    expect(projectToggle('payments-api').getAttribute('aria-expanded')).toBe('true');
    expect(projectToggle('ledger-core').getAttribute('aria-expanded')).toBe('true');
    expect(worktreeButton(projectRows('payments-api')).hasAttribute('aria-expanded')).toBe(false);
    expect(worktreeButton(projectRows('ledger-core')).hasAttribute('aria-expanded')).toBe(false);
    expect(document.querySelector('[data-worktree-entries]')).toBeNull();
  });

  it('marks only the current branch row as the page', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    await openWorktree();
    await mountRail();
    expect(worktreeButton(projectRows('payments-api')).getAttribute('aria-current')).toBe('page');
    expect(worktreeButton(projectRows('ledger-core')).hasAttribute('aria-current')).toBe(false);
  });

  it('toggles a folder and keeps the other one', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    await mountRail();

    fireEvent.click(projectToggle('payments-api'));
    await settle();

    expect(projectToggle('payments-api').getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('list', { name: 'payments-api worktrees' })).toBeNull();
    expect(projectRows('ledger-core')).toBeDefined();
  });

  it('keeps what you collapsed across a reload, per session', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    await openWorktree();
    await mountRail();
    fireEvent.click(projectToggle('ledger-core'));
    await settle();
    cleanup();

    await mountRail();

    expect(projectToggle('ledger-core').getAttribute('aria-expanded')).toBe('false');
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.sessionRailTreeOpen) ?? '{}',
    );
    expect(Object.keys(typeof stored === 'object' && stored !== null ? stored : {})).toEqual([
      sessionId,
    ]);
  });

  it('leads each branch with its pull request state icon in its color', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    patchRequest({ mountId: mount.mountId, patch: { state: 'queued' } });
    patchRequest({ mountId: ledgerMount.mountId, patch: { state: 'closed' } });
    await mountRail();
    fireEvent.click(screen.getByRole('button', { name: '1 finished' }));
    await settle();
    const closed = screen
      .getByRole('list', { name: 'Finished branches' })
      .querySelector('[data-pr-state]');

    expect(prMarkOf('payments-api')?.getAttribute('data-pr-state')).toBe('queued');
    expect(prMarkOf('payments-api')?.getAttribute('data-pr-tone')).toBe('neutral');
    expect(closed?.getAttribute('data-pr-state')).toBe('closed');
    expect(closed?.getAttribute('data-pr-tone')).toBe('neutral');
  });

  it('draws a draft pull request gray and a branch with none as a neutral branch glyph', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    patchRequest({ mountId: mount.mountId, patch: { isDraft: true } });
    useAppStore.setState((state) => {
      const ledger = state.mountGithub[ledgerMount.mountId];
      return ledger === undefined
        ? {}
        : { mountGithub: { ...state.mountGithub, [ledgerMount.mountId]: { ...ledger, pr: null } } };
    });
    await mountRail();

    expect(prMarkOf('payments-api')?.getAttribute('data-pr-state')).toBe('draft');
    expect(prMarkOf('payments-api')?.getAttribute('data-pr-tone')).toBe('neutral');
    expect(prMarkOf('ledger-core')?.getAttribute('data-pr-state')).toBe('none');
    expect(prMarkOf('ledger-core')?.getAttribute('data-pr-tone')).toBe('neutral');
  });
});
