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
import type { BaseDivergence, Project, WorkspaceGitStatus, WorkspaceId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { revealLabelOf } from '../../../../shared/utils/revealLabelOf';
import { WorkspaceProjectsSection } from './WorkspaceProjectsSection';

let useAppStore: StoryStore;

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const PAYMENTS = aProject({
  workspaceId: WORKSPACE,
  name: 'payments-api',
  kind: 'repo',
  rootPath: '/work/payments-api',
  baseBranch: 'main',
});
const RELAY = aProject({
  workspaceId: WORKSPACE,
  name: 'notify-relay',
  kind: 'repo',
  rootPath: '/work/notify-relay',
  baseBranch: 'main',
});
const LEDGER = aProject({
  workspaceId: WORKSPACE,
  name: 'ledger-core',
  kind: 'repo',
  rootPath: '/work/ledger-core',
  baseBranch: 'main',
});

type ReportParams = {
  readonly state: BaseDivergence['state'];
  readonly ahead?: number;
  readonly behind?: number;
  readonly uncommitted?: number;
  readonly checkoutBranch?: string;
};

const reportOf = ({
  state,
  ahead = 0,
  behind = 0,
  uncommitted = 0,
  checkoutBranch = 'main',
}: ReportParams): BaseDivergence => ({
  state,
  base: 'main',
  upstream: 'origin/main',
  ahead,
  behind,
  checkoutBranch,
  uncommitted,
  message: state === 'fetch-failed' ? 'Could not resolve host: github.com' : null,
});

type StatusParams = {
  readonly state?: WorkspaceGitStatus['state'];
  readonly behind?: number;
};

const statusOf = ({ state = 'ready', behind = 0 }: StatusParams): WorkspaceGitStatus => ({
  state,
  branch: state === 'ready' ? 'main' : null,
  headSubject: state === 'ready' ? 'Bump the lockfile' : null,
  upstreamDistance: { kind: 'known', ahead: 0, behind },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: state === 'ready' ? 'origin/main' : null,
  inProgress: null,
});

type DivergenceArgs = {
  readonly projectPath: string;
  readonly maxAgeMs: number;
};

const isDivergenceArgs = (args: unknown): args is DivergenceArgs =>
  typeof args === 'object' && args !== null && 'maxAgeMs' in args && 'projectPath' in args;

type Answers = Readonly<Record<string, BaseDivergence>>;

type MountParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly answers: Answers;
  readonly status?: WorkspaceGitStatus;
  readonly extra?: Readonly<Record<string, unknown>>;
};

const mount = async ({ projects, answers, status, extra = {} }: MountParams): Promise<void> => {
  useAppStore.setState({
    projects,
    currentWorkspaceId: WORKSPACE,
    detectedEditors: [{ binary: 'code', label: 'VS Code' }],
  });
  stubStoryInvoke({
    detect_editors: [{ binary: 'code', label: 'VS Code' }],
    project_git_status: status ?? statusOf({}),
    repo_identity: null,
    worktree_repo_default_base_branch: 'main',
    worktree_list_branch_names: ['main'],
    folder_git_probe: null,
    goodboy_ignore_status: { source: 'unknown', path: null, line: null },
    project_scripts_scan: [],
    worktree_carry_candidates: [],
    worktree_setup_proposal: null,
    repo_base_divergence: ({ projectPath }: DivergenceArgs) =>
      answers[projectPath] ?? reportOf({ state: 'up-to-date' }),
    ...extra,
  });
  render(
    <ToastProvider>
      <WorkspaceProjectsSection workspaceId={WORKSPACE} />
    </ToastProvider>,
  );
  await act(async () => {
    await useAppStore.getState().checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 0 });
  });
  await waitFor(() => expect(useAppStore.getState().repoCheckInFlight[WORKSPACE]).toBe(false));
};

const line = (): HTMLElement => screen.getByRole('group', { name: 'Updates from origin' });

const rowOf = ({ name }: { readonly name: string }): HTMLElement => {
  const row = document.querySelector<HTMLElement>(`[data-project-row="${name}"]`);
  if (row === null) {
    throw new Error(`no row for ${name}`);
  }
  return row;
};

const rowNames = (): ReadonlyArray<string | null> =>
  Array.from(document.querySelectorAll('[data-project-row]'), (row) =>
    row.getAttribute('data-project-row'),
  );

const openRow = ({ name }: { readonly name: string }): void => {
  fireEvent.click(screen.getByRole('button', { name: `Edit ${name}` }));
};

const callsOf = ({ command }: { readonly command: string }) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the updates on the list of projects', () => {
  it('says how far a project is behind on its own row and pulls it there', async () => {
    await mount({
      projects: [PAYMENTS, LEDGER],
      answers: { [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3 }) },
      extra: { checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 3 } },
    });

    expect(rowNames()).toEqual(['payments-api', 'ledger-core']);
    within(rowOf({ name: 'payments-api' })).getByText('3 behind');
    expect(within(rowOf({ name: 'ledger-core' })).queryByText('Up to date')).toBeNull();
    expect(
      within(rowOf({ name: 'ledger-core' })).queryByRole('button', { name: /^(Pull|Retry)/ }),
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Pull main in payments-api' }));

    await waitFor(() => expect(callsOf({ command: 'checkout_update_base' })).toHaveLength(1));
    expect(callsOf({ command: 'checkout_update_base' })[0]?.[1]).toEqual(
      expect.objectContaining({ checkoutPath: PAYMENTS.rootPath, baseBranch: 'main' }),
    );
    expect(
      screen.getByRole('button', { name: 'Edit payments-api' }).getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it('lists every project once, the ones that need something first, with one search box', async () => {
    const quiet = Array.from({ length: 9 }, (_, index) =>
      aProject({
        workspaceId: WORKSPACE,
        name: `acme-tool-${index}`,
        kind: 'repo',
        rootPath: `/work/acme-tool-${index}`,
        baseBranch: 'main',
      }),
    );
    await mount({
      projects: [...quiet, PAYMENTS, LEDGER, RELAY],
      answers: {
        [PAYMENTS.rootPath]: reportOf({ state: 'fetch-failed' }),
        [LEDGER.rootPath]: reportOf({ state: 'diverged', ahead: 1, behind: 2 }),
        [RELAY.rootPath]: reportOf({ state: 'behind', behind: 1 }),
      },
    });

    expect(rowNames().slice(0, 4)).toEqual([
      'notify-relay',
      'ledger-core',
      'payments-api',
      'acme-tool-0',
    ]);
    const [search, ...others] = screen.getAllByRole('searchbox');
    expect(others).toEqual([]);
    if (search === undefined) {
      throw new Error('no search box');
    }

    fireEvent.change(search, { target: { value: 'core' } });
    expect(rowNames()).toEqual(['ledger-core']);
    fireEvent.change(search, { target: { value: 'zzz' } });
    screen.getByText('No project matches');
  });

  it('sums it up in one line, with when it was checked and Check now', async () => {
    await mount({
      projects: [PAYMENTS, LEDGER, RELAY],
      answers: {
        [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3 }),
        [LEDGER.rootPath]: reportOf({ state: 'diverged', ahead: 1, behind: 2 }),
      },
    });

    expect(line().textContent).toMatch(/^2 repositories behindChecked /);
    const before = callsOf({ command: 'repo_base_divergence' }).length;
    fireEvent.click(within(line()).getByRole('button', { name: 'Check now' }));
    await waitFor(() =>
      expect(callsOf({ command: 'repo_base_divergence' }).length).toBeGreaterThan(before),
    );
  });

  it('says only when it was checked while nothing is behind', async () => {
    await mount({ projects: [PAYMENTS, LEDGER], answers: {} });

    expect(line().textContent).toMatch(/^Checked /);
    expect(screen.queryByText('Up to date')).toBeNull();
  });

  it('pulls all the ones that can fast-forward, never a diverged one', async () => {
    await mount({
      projects: [PAYMENTS, LEDGER, RELAY],
      answers: {
        [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3 }),
        [LEDGER.rootPath]: reportOf({ state: 'diverged', ahead: 1, behind: 2 }),
        [RELAY.rootPath]: reportOf({ state: 'behind', behind: 1 }),
      },
      extra: { checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 3 } },
    });

    const ledger = within(rowOf({ name: 'ledger-core' }));
    ledger.getByText('Diverged ↑1 ↓2');
    ledger.getByText(
      'main and origin/main both have new commits. Merge or rebase main in the terminal.',
    );
    ledger.getByRole('button', { name: 'Open in Terminal: ledger-core' });
    expect(ledger.queryByRole('button', { name: /^Pull/ })).toBeNull();

    fireEvent.click(within(line()).getByRole('button', { name: 'Pull all' }));

    await waitFor(() => expect(callsOf({ command: 'checkout_update_base' })).toHaveLength(2));
    const paths = callsOf({ command: 'checkout_update_base' }).map(([, args]) => args);
    expect(paths).toEqual([
      expect.objectContaining({ checkoutPath: PAYMENTS.rootPath }),
      expect.objectContaining({ checkoutPath: RELAY.rootPath }),
    ]);
  });

  it('keeps Pull all mounted, busy and focused until its request settles', async () => {
    const finishers: Array<() => void> = [];
    await mount({
      projects: [PAYMENTS, RELAY],
      answers: {
        [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3 }),
        [RELAY.rootPath]: reportOf({ state: 'behind', behind: 1 }),
      },
      extra: {
        checkout_update_base: () =>
          new Promise((done) => {
            finishers.push(() => done({ base: 'main', checkoutBranch: 'main', commitsPulled: 1 }));
          }),
      },
    });

    const button = within(line()).getByRole('button', { name: 'Pull all' });
    button.focus();
    fireEvent.click(button);

    await waitFor(() => expect(callsOf({ command: 'checkout_update_base' })).toHaveLength(2));
    const busy = within(line()).getByRole('button', { name: 'Pulling' });
    expect(busy).toBe(button);
    expect(document.activeElement).toBe(button);

    await act(async () => {
      finishers.forEach((finish) => finish());
    });
    await waitFor(() =>
      expect(within(line()).queryByRole('button', { name: 'Pulling' })).toBeNull(),
    );
  });

  it('shows no Pull all while only one project can pull', async () => {
    await mount({
      projects: [PAYMENTS, LEDGER],
      answers: { [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3 }) },
    });

    expect(screen.queryByRole('button', { name: 'Pull all' })).toBeNull();
    screen.getByRole('button', { name: 'Pull main in payments-api' });
  });

  it('pulls the only one behind from the line on top, named', async () => {
    await mount({
      projects: [PAYMENTS, LEDGER],
      answers: { [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3 }) },
      extra: { checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 3 } },
    });

    fireEvent.click(within(line()).getByRole('button', { name: 'Pull payments-api' }));

    await waitFor(() => expect(callsOf({ command: 'checkout_update_base' })).toHaveLength(1));
    expect(callsOf({ command: 'checkout_update_base' })[0]?.[1]).toEqual(
      expect.objectContaining({ checkoutPath: PAYMENTS.rootPath }),
    );
  });

  it('pulls a checkout with changed files on its base branch', async () => {
    await mount({
      projects: [PAYMENTS],
      answers: {
        [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 316, uncommitted: 16 }),
      },
      extra: { checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 316 } },
    });

    const row = within(rowOf({ name: 'payments-api' }));
    expect(row.queryByText(/Commit or stash/)).toBeNull();
    fireEvent.click(row.getByRole('button', { name: 'Pull main in payments-api' }));

    await waitFor(() => expect(callsOf({ command: 'checkout_update_base' })).toHaveLength(1));
  });

  it('puts a project that is behind above the starred ones', async () => {
    await mount({
      projects: [{ ...LEDGER, starredAt: LEDGER.createdAt }, PAYMENTS],
      answers: { [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3 }) },
    });

    expect(rowNames()).toEqual(['payments-api', 'ledger-core']);
  });

  it('says a feature checkout stays where it is when main is pulled', async () => {
    await mount({
      projects: [PAYMENTS],
      answers: {
        [PAYMENTS.rootPath]: reportOf({
          state: 'behind',
          behind: 1,
          checkoutBranch: 'mara/ledger-export',
          uncommitted: 4,
        }),
      },
    });

    const row = within(rowOf({ name: 'payments-api' }));
    row.getByRole('button', { name: 'Pull main in payments-api' });
    row.getByText(
      'Pull updates main without switching: your checkout stays on mara/ledger-export.',
    );
  });

  it('names the files in the way under the row, keeps Pull and opens the terminal there', async () => {
    const refusal =
      'The new commits also change src/totals.ts. Commit or move your copy, then pull again.';
    await mount({
      projects: [PAYMENTS],
      answers: { [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3, uncommitted: 2 }) },
      extra: {
        checkout_update_base: async () => {
          throw new Error(refusal);
        },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Pull main in payments-api' }));

    const row = within(rowOf({ name: 'payments-api' }));
    await row.findByText(refusal);
    await row.findByRole('button', { name: 'Pull main in payments-api' });
    fireEvent.click(row.getByRole('button', { name: 'Open in Terminal: payments-api' }));
    const tabs = Object.values(useAppStore.getState().terminalTabs).flat();
    expect(tabs.map((tab) => tab.cwd)).toEqual([PAYMENTS.rootPath]);
  });

  it('drops the refusal once the project is up to date', async () => {
    const answers: Record<string, BaseDivergence> = {
      [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 3 }),
    };
    await mount({
      projects: [PAYMENTS],
      answers,
      extra: {
        checkout_update_base: async () => {
          throw new Error('files in the way');
        },
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Pull main in payments-api' }));
    const row = within(rowOf({ name: 'payments-api' }));
    await row.findByText('files in the way');

    answers[PAYMENTS.rootPath] = reportOf({ state: 'up-to-date' });
    fireEvent.click(within(line()).getByRole('button', { name: 'Check now' }));

    await waitFor(() => expect(row.queryByText('files in the way')).toBeNull());
  });

  it('says what to do for a project with no upstream, in its fold', async () => {
    await mount({
      projects: [PAYMENTS],
      answers: { [PAYMENTS.rootPath]: reportOf({ state: 'no-upstream' }) },
    });

    openRow({ name: 'payments-api' });

    const git = await screen.findByRole('region', { name: 'Git of payments-api' });
    within(git).getByText(/Push it or link it in the terminal/);
    within(git).getByRole('button', { name: 'Open in Terminal: payments-api' });
  });

  it('shows a failed check with Retry on its row, and Retry fetches again without the cache', async () => {
    await mount({
      projects: [PAYMENTS],
      answers: { [PAYMENTS.rootPath]: reportOf({ state: 'fetch-failed' }) },
    });
    const row = within(rowOf({ name: 'payments-api' }));
    row.getByText('Could not resolve host: github.com');

    stubStoryInvoke({
      project_git_status: statusOf({}),
      repo_identity: null,
      folder_git_probe: null,
      goodboy_ignore_status: { source: 'unknown', path: null, line: null },
      repo_base_divergence: reportOf({ state: 'behind', behind: 2 }),
    });
    fireEvent.click(row.getByRole('button', { name: 'Retry the check of payments-api' }));

    await within(rowOf({ name: 'payments-api' })).findByText('2 behind');
    const last = callsOf({ command: 'repo_base_divergence' }).at(-1)?.[1];
    expect(isDivergenceArgs(last) ? last.maxAgeMs : null).toBe(0);
  });

  it('draws no line and no state for folders without git', async () => {
    useAppStore.setState({
      currentWorkspaceId: WORKSPACE,
      projects: [
        aProject({
          workspaceId: WORKSPACE,
          name: 'acme-notes',
          kind: 'folder',
          rootPath: '/mock/Documents/acme-notes',
        }),
      ],
    });
    stubStoryInvoke({ folder_git_probe: null });
    render(
      <ToastProvider>
        <WorkspaceProjectsSection workspaceId={WORKSPACE} />
      </ToastProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(rowNames()).toEqual(['acme-notes']);
    expect(screen.queryByRole('group', { name: 'Updates from origin' })).toBeNull();
  });
});

describe('the fold of a project row', () => {
  it('says the state of an up to date project, with one editor button and one Finder button', async () => {
    await mount({ projects: [PAYMENTS], answers: {} });

    openRow({ name: 'payments-api' });

    const git = await screen.findByRole('region', { name: 'Git of payments-api' });
    within(git).getByText('Same commit as origin/main.');
    await within(git).findByText('In sync and clean');
    expect(screen.getAllByRole('button', { name: 'Open in editor' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: revealLabelOf() })).toHaveLength(1);
    expect(screen.getAllByRole('combobox', { name: 'Base branch' })).toHaveLength(1);
  });

  it('opens the init guide for a folder without a repository and starts one', async () => {
    await mount({
      projects: [PAYMENTS],
      answers: {},
      status: statusOf({ state: 'absent' }),
      extra: { repo_init: null },
    });
    await act(async () => {
      await useAppStore.getState().loadProjectGitStatus({ projectId: PAYMENTS.id });
    });

    openRow({ name: 'payments-api' });
    await screen.findByText('This folder has no git repository yet');
    fireEvent.click(screen.getByRole('button', { name: 'Start a repository' }));

    await waitFor(() =>
      expect(callsOf({ command: 'repo_init' })[0]?.[1]).toEqual({ path: PAYMENTS.rootPath }),
    );
  });

  it('offers one way to pull while the base branch is the one checked out', async () => {
    await mount({
      projects: [PAYMENTS],
      answers: { [PAYMENTS.rootPath]: reportOf({ state: 'behind', behind: 2 }) },
      status: statusOf({ behind: 2 }),
    });

    openRow({ name: 'payments-api' });
    const git = await screen.findByRole('region', { name: 'Git of payments-api' });
    await within(git).findByText(/Sessions keep working in their own worktree/);

    screen.getByRole('button', { name: 'Pull main in payments-api' });
    expect(within(git).queryByRole('button', { name: /Fast-forward/ })).toBeNull();
    expect(within(git).queryByText('2 to pull')).toBeNull();
  });

  it('fast-forwards the checkout', async () => {
    await mount({
      projects: [PAYMENTS],
      answers: {},
      status: statusOf({ behind: 2 }),
      extra: {
        checkout_fast_forward: { branch: 'main', upstream: 'origin/main', commitsPulled: 2 },
      },
    });

    openRow({ name: 'payments-api' });
    fireEvent.click(
      await screen.findByRole('button', { name: /Fast-forward main to origin\/main/ }),
    );

    await waitFor(() => expect(callsOf({ command: 'checkout_fast_forward' })).toHaveLength(1));
  });
});
