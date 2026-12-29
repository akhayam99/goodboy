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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { BaseDivergence, IsoDateTime, Project, WorkspaceId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { RepoPullBadge } from '.';

let useAppStore: StoryStore;

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });

type ProjectParams = {
  readonly name: string;
  readonly isStarred?: boolean;
};

const projectOf = ({ name, isStarred = false }: ProjectParams): Project =>
  aProject({
    workspaceId: WORKSPACE,
    name,
    kind: 'repo',
    rootPath: `/work/${name}`,
    baseBranch: 'main',
    ...(isStarred && { starredAt: brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' }) }),
  });

const LEDGER = projectOf({ name: 'ledger-core' });
const PAYMENTS = projectOf({ name: 'payments-api', isStarred: true });
const RELAY = projectOf({ name: 'notify-relay' });

type ReportParams = {
  readonly behind: number;
  readonly state?: BaseDivergence['state'];
};

const reportOf = ({
  behind,
  state = behind === 0 ? 'up-to-date' : 'behind',
}: ReportParams): BaseDivergence => ({
  state,
  base: 'main',
  upstream: 'origin/main',
  ahead: state === 'diverged' ? 1 : 0,
  behind,
  checkoutBranch: 'main',
  uncommitted: 0,
  message: null,
});

type PathArgs = {
  readonly checkoutPath: string;
};

type MountParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly update?: (args: PathArgs) => unknown;
};

const PAST_THE_HOLD_MS = 2_200;

const PULLED = { base: 'main', checkoutBranch: 'main', commitsPulled: 1 };

const mount = ({ projects, update = () => PULLED }: MountParams): void => {
  const pulled = new Set<string>();
  useAppStore.setState({
    projects,
    currentWorkspaceId: WORKSPACE,
    repoCheckedAt: { [WORKSPACE]: Date.now() },
    repoDivergence: Object.fromEntries(
      projects.map((project) => [project.id, reportOf({ behind: 2 })]),
    ),
  });
  stubStoryInvoke({
    project_git_status: {
      state: 'ready',
      branch: 'main',
      headSubject: 'Round the settlement totals',
      upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
      workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
      upstream: 'origin/main',
      inProgress: null,
    },
    repo_identity: null,
    checkout_update_base: async (args: PathArgs) => {
      const result = await update(args);
      pulled.add(args.checkoutPath);
      return result;
    },
    repo_base_divergence: ({ projectPath }: { readonly projectPath: string }) =>
      reportOf({ behind: pulled.has(projectPath) ? 0 : 2 }),
  });
  render(
    <ToastProvider>
      <button type="button" data-shell-rail-item="workspacePage">
        Workspace
      </button>
      <RepoPullBadge workspaceId={WORKSPACE} place="sidebar" />
    </ToastProvider>,
  );
};

const badge = (): HTMLElement => screen.getByRole('button', { name: /repositor(y|ies) behind/ });

const open = (): HTMLElement => {
  fireEvent.click(badge());
  return screen.getByRole('dialog', { name: 'Projects to pull' });
};

const rowNames = (): ReadonlyArray<string | null> =>
  Array.from(document.querySelectorAll('[data-pull-row]'), (row) =>
    row.getAttribute('data-pull-row'),
  );

const pullOf = ({ name }: { readonly name: string }): HTMLElement =>
  screen.getByRole('button', { name: `Pull main in ${name}` });

const updates = () =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'checkout_update_base');

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the pull badge', () => {
  it('lists the projects behind, starred first, with their count and Pull', () => {
    mount({ projects: [LEDGER, RELAY, PAYMENTS] });

    const dialog = within(open());
    expect(rowNames()).toEqual(['payments-api', 'ledger-core', 'notify-relay']);
    dialog.getByText('3 repositories behind');
    expect(dialog.getAllByText('2 behind')).toHaveLength(3);
    dialog.getByRole('button', { name: 'Pull all' });
    dialog.getByText(/^Checked /);
    expect(updates()).toHaveLength(0);
  });

  it('has no Pull all for one project', () => {
    mount({ projects: [LEDGER] });

    const dialog = within(open());
    dialog.getByText('1 repository behind');
    expect(dialog.queryByRole('button', { name: 'Pull all' })).toBeNull();
    pullOf({ name: 'ledger-core' });
  });

  it('is not there while nothing is behind', () => {
    mount({ projects: [] });

    expect(screen.queryByRole('button', { name: /behind/ })).toBeNull();
  });

  it('pulls all, keeps a done row for a moment, and says when nothing is left without closing', async () => {
    mount({ projects: [LEDGER, PAYMENTS] });
    const dialog = within(open());

    fireEvent.click(dialog.getByRole('button', { name: 'Pull all' }));

    await waitFor(() => expect(dialog.getAllByText('Up to date')).toHaveLength(2));
    dialog.getByText('Nothing left to pull');
    await waitFor(() => expect(rowNames()).toEqual([]), { timeout: 5_000 });
    screen.getByRole('dialog', { name: 'Projects to pull' });
    expect(screen.queryByText(/Updated 2 repos/)).toBeNull();
  });

  it('never takes a done row away under the pointer', async () => {
    mount({ projects: [LEDGER, PAYMENTS] });
    const dialog = within(open());
    const list = dialog.getByRole('list', { name: 'Projects to pull' });
    fireEvent.pointerEnter(list);
    fireEvent.click(pullOf({ name: 'payments-api' }));
    await dialog.findByText('Up to date');

    vi.useFakeTimers();
    act(() => void vi.advanceTimersByTime(PAST_THE_HOLD_MS));
    expect(rowNames()).toEqual(['payments-api', 'ledger-core']);

    vi.useRealTimers();
    fireEvent.pointerLeave(list);
    await waitFor(() => expect(rowNames()).toEqual(['ledger-core']), { timeout: 5_000 });
  });

  it('keeps a failure in its own row and pulls the others', async () => {
    const reason =
      'The new commits also change src/totals.ts. Commit or move your copy, then pull again.';
    mount({
      projects: [LEDGER, PAYMENTS],
      update: ({ checkoutPath }) => {
        if (checkoutPath === LEDGER.rootPath) {
          throw new Error(reason);
        }
        return PULLED;
      },
    });
    const dialog = within(open());

    fireEvent.click(dialog.getByRole('button', { name: 'Pull all' }));

    const alert = await dialog.findByRole('alert');
    expect(alert.textContent).toBe(reason);
    expect(alert.closest('[data-pull-row]')?.getAttribute('data-pull-row')).toBe('ledger-core');
    await dialog.findByText('Up to date');
    pullOf({ name: 'ledger-core' });
    screen.getByRole('button', { name: "1 repository behind, 1 couldn't be pulled" });
    expect(useAppStore.getState().notifications).toEqual([]);
  });

  it('folds the words of git under a plain sentence', async () => {
    const words = "fatal: impossibile bloccare il riferimento 'refs/heads/main'";
    mount({
      projects: [LEDGER],
      update: () => {
        throw new Error(`git failed: ${words}`);
      },
    });
    const dialog = within(open());

    fireEvent.click(pullOf({ name: 'ledger-core' }));

    const alert = await dialog.findByRole('alert');
    expect(alert.textContent).toBe(
      'Git stopped this pull. Check the folder in the terminal, then pull again.',
    );
    expect(dialog.queryByText(words)).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'What git said' }));
    dialog.getByText(words);
  });

  it('goes on after closing, marks the badge and puts a failure in the bell, whose Retry pulls it again', async () => {
    let finish: () => void = () => undefined;
    let isRefusing = true;
    mount({
      projects: [LEDGER],
      update: async () => {
        await new Promise<void>((done) => {
          finish = done;
        });
        if (isRefusing) {
          throw new Error('Could not resolve host: github.com');
        }
        return PULLED;
      },
    });
    open();
    fireEvent.click(pullOf({ name: 'ledger-core' }));
    fireEvent.click(badge());
    await waitFor(() => expect(badge().getAttribute('aria-busy')).toBe('true'));

    await act(async () => finish());

    await screen.findByRole('button', { name: "1 repository behind, 1 couldn't be pulled" });
    await waitFor(() => expect(useAppStore.getState().notifications).toHaveLength(1));
    const [notification] = useAppStore.getState().notifications;
    expect(notification).toMatchObject({
      title: "Couldn't pull ledger-core",
      body: "Couldn't reach origin. Check your connection, then pull again.",
      severity: 'warning',
    });

    isRefusing = false;
    const action = notification?.action;
    if (action?.kind !== 'retry-action') {
      throw new Error('the notification has no retry');
    }
    const { runActionRetry } = await import('../../../../store/slices/notifications/actionRetries');
    const retried = runActionRetry({ retryId: action.retryId });
    await waitFor(() => expect(updates()).toHaveLength(2));
    await act(async () => finish());
    await retried;
    await waitFor(() => expect(screen.queryByRole('button', { name: /behind/ })).toBeNull());
  });

  it('focuses the first Pull, moves with the arrows and Tab, and gives the focus back on Escape', () => {
    mount({ projects: [LEDGER, PAYMENTS] });
    open();
    expect(document.activeElement).toBe(pullOf({ name: 'payments-api' }));

    fireEvent.keyDown(pullOf({ name: 'payments-api' }), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(pullOf({ name: 'ledger-core' }));
    fireEvent.keyDown(pullOf({ name: 'ledger-core' }), { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(pullOf({ name: 'payments-api' }));

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).toBe(badge());
  });

  it('moves the focus on when the pulled row loses its button', async () => {
    mount({ projects: [LEDGER, PAYMENTS] });
    const dialog = within(open());

    fireEvent.click(pullOf({ name: 'payments-api' }));
    await dialog.findByText('Up to date');

    expect(document.activeElement).toBe(pullOf({ name: 'ledger-core' }));
  });

  it('hands the focus to the Workspace row when the badge leaves with the popover', async () => {
    mount({ projects: [LEDGER] });
    const dialog = within(open());
    fireEvent.click(pullOf({ name: 'ledger-core' }));
    await dialog.findByText('Nothing left to pull');

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(document.activeElement?.textContent).toBe('Workspace');
  });

  it('shows a pull started somewhere else', () => {
    mount({ projects: [LEDGER, PAYMENTS] });
    const dialog = within(open());

    act(() => {
      useAppStore.setState({ repoPull: { [LEDGER.id]: { kind: 'pulling', behind: 2 } } });
    });

    expect(pullOf({ name: 'ledger-core' }).getAttribute('aria-busy')).toBe('true');
    expect(dialog.getAllByText('Pulling')).toHaveLength(1);
  });

  it('goes to the projects from the foot and closes', () => {
    mount({ projects: [LEDGER] });
    const dialog = within(open());

    fireEvent.click(dialog.getByRole('button', { name: 'Open projects' }));

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'workspace', tab: 'projects' });
    expect(badge().getAttribute('aria-expanded')).toBe('false');
  });
});
