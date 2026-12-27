// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    listArtifactComments: async () => [],
  }),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(async () => null) }));
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId } from '@goodboy/types';
import type { IsoDateTime, MountId, PullRequestState, WorktreeStatus } from '@goodboy/types';
import type { GitlabMergeRequest } from '../../../../features/integrations/gitlab/client';
import type { MountGitlabMrState } from '../../../../store/slices/mount-request/state';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { branchPlace, sessionPlace } from '../../../../store/slices/navigation/place';
import type { RebaseAllBranchState, RebaseAllRun } from '../../../../store/slices/rebaseAll/types';
import { resetWorktreeStatusCache } from '../../../../store/runtime/worktreeStatuses/cache';
import { ToastProvider } from '../../../../shared/components/Toast';
import { worktreeStatusOf } from '../../../../test/worktreeStatusOf';
import {
  ledgerCore,
  mountGithubOf,
  mountOf,
  paymentsApi,
  seedColumn,
  sessionOf,
} from '../../../../features/workspace/testing/sessionColumn';
import { brandedId } from '../../../../features/history/testing/brandedId';
import { ObjectMenuProvider } from '../../../../features/actions/components/ObjectMenuProvider';
import { RebaseAllCard } from '../../../history/RebaseAllCard';
import { useRebaseStatuses } from '../../../history/useRebaseStatuses';
import { SessionOverviewPane } from '../SessionOverviewPane';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { MOUNT_PUT_TASK_EVENT, mountEventName } from '../../../../features/actions/kinds/mount';
import { runObjectAction } from '../../../../features/actions/registry';

let useAppStore: StoryStore;

beforeAll(async () => {
  await import('../SessionOverviewPane/ProjectMountRows/MountProjectList');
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

const MICROTASKS = 50;

const settle = async (): Promise<void> => {
  await act(async () => {
    for (let turn = 0; turn < MICROTASKS; turn += 1) {
      await Promise.resolve();
    }
  });
};

const showOverview = async (): Promise<void> => {
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <SessionOverviewPane session={session} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  await settle();
};

type LineProps = {
  readonly isOffered: boolean;
};

const RebaseLine = ({ isOffered }: LineProps) => {
  useRebaseStatuses({ sessionId });
  return <RebaseAllCard sessionId={sessionId} isOffered={isOffered} />;
};

const showLine = async ({ isOffered }: LineProps): Promise<void> => {
  render(
    <ToastProvider>
      <RebaseLine isOffered={isOffered} />
    </ToastProvider>,
  );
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

const branchOf = (name: string): MountSeed => ({ name });

type MountSeed = {
  readonly name: string;
};

type ExtraParams = {
  readonly seed: MountSeed;
  readonly state: PullRequestState['state'] | null;
  readonly number: number;
};

const extraMount = ({ seed: { name }, state, number }: ExtraParams): MountId => {
  const extra = {
    ...mount,
    mountId: brandedId<MountId>({ value: `mount-${name}` }),
    branch: `hl/${name}`,
    worktreePath: `/tmp/payments-api/worktrees/${name}`,
  };
  const base = mountGithubOf({ mount: extra, number });
  useAppStore.setState((current) => ({
    sessionProjectMounts: {
      ...current.sessionProjectMounts,
      [sessionId]: [...(current.sessionProjectMounts[sessionId] ?? []), extra],
    },
    mountGithub: {
      ...current.mountGithub,
      [extra.mountId]:
        state === null || base.pr === null
          ? { ...base, pr: null }
          : { ...base, pr: { ...base.pr, state } },
    },
  }));
  return extra.mountId;
};

type RunParams = {
  readonly states: ReadonlyArray<readonly [MountId, RebaseAllBranchState, string | null]>;
  readonly phase?: RebaseAllRun['phase'];
};

const seedRun = ({ states, phase = 'running' }: RunParams): void => {
  useAppStore.setState({
    rebaseAllRuns: {
      [sessionId]: {
        id: 'run-1',
        sessionId,
        startedAt: Date.now(),
        shouldTidy: false,
        isAborted: false,
        phase,
        autoAgentId: null,
        error: null,
        branches: states.map(([mountId, state, message]) => ({
          mountId,
          projectName: 'payments-api',
          branch: 'hl/x',
          state,
          message,
        })),
      },
    },
  });
};

const rebaseAllHeader = (): HTMLElement => {
  const header = document.querySelector<HTMLElement>('[data-rebase-all]');
  if (header === null) {
    throw new Error('Branches shows no Rebase all line');
  }
  return header;
};

type NameParams = {
  readonly name: string;
};

const rowOf = ({ name }: NameParams): HTMLElement => {
  const row = screen
    .getByRole('button', { name: new RegExp(`^${name}, `) })
    .closest<HTMLElement>('[data-branch-row]');
  if (row === null) {
    throw new Error(`no row for ${name}`);
  }
  return row;
};

const branches = (): HTMLElement => screen.getByRole('region', { name: 'Branches' });

const wordOf = ({ name }: NameParams): string =>
  rowOf({ name }).querySelector('[data-board-word]')?.textContent ?? '';

const behindOf = ({ name }: NameParams): string | null =>
  rowOf({ name }).querySelector('[data-branch-behind] > :last-child')?.textContent ?? null;

describe('rebase all above the branches', () => {
  const seedBatch = async (): Promise<ReadonlyArray<MountId>> => {
    seed({ status: worktreeStatusOf({ behind: 4 }) });
    useAppStore.setState({ sessionProjectMounts: { [sessionId]: [] }, mountGithub: {} });
    const ids = ['one', 'two', 'three', 'four', 'five', 'six'].map((name, index) =>
      extraMount({ seed: branchOf(name), state: 'open', number: 100 + index }),
    );
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId }) });
    await showOverview();
    return ids;
  };

  it('draws no separate progress list: the state lives on each branch row', async () => {
    const ids = await seedBatch();
    const STATES: ReadonlyArray<readonly [RebaseAllBranchState, string | null]> = [
      ['rebased', null],
      ['rebased', null],
      ['rebasing', null],
      ['queued', null],
      ['conflict', null],
      ['failed', 'origin cannot be reached'],
    ];
    seedRun({
      states: ids.map((id, index) => [
        id,
        STATES[index]?.[0] ?? 'queued',
        STATES[index]?.[1] ?? null,
      ]),
    });
    await settle();

    const card = branches();
    expect(card.querySelectorAll('[data-rebase-all]')).toHaveLength(1);
    expect(wordOf({ name: 'hl/one' })).toBe('Rebased');
    expect(wordOf({ name: 'hl/two' })).toBe('Rebased');
    expect(wordOf({ name: 'hl/three' })).toBe('Rebasing');
    expect(wordOf({ name: 'hl/four' })).toBe('Queued');
    expect(wordOf({ name: 'hl/five' })).toBe('Rebase stopped');
    expect(wordOf({ name: 'hl/six' })).toBe('Failed');
  });

  it('counts the batch in the line and keeps the size of its button', async () => {
    const ids = await seedBatch();
    cleanup();
    await showLine({ isOffered: true });
    const idle = (): HTMLElement => {
      const header = document.querySelector<HTMLElement>('[data-rebase-all]');
      if (header === null) {
        throw new Error('no Rebase all header');
      }
      return header;
    };
    await waitFor(() => expect(idle().textContent).toContain('6 branches behind'));
    const idleLine = idle();
    const idleSize = within(idleLine).getByRole('button', { name: /Rebase all/ }).dataset.size;

    seedRun({
      states: ids.map((id, index) => [
        id,
        index < 2 ? 'rebased' : index === 2 ? 'rebasing' : 'queued',
        null,
      ]),
    });
    await settle();

    expect(idle().textContent).toContain('Rebasing 3 of 6');
    expect(idle().textContent).not.toContain('branches behind');
    expect(idle()).toBe(idleLine);
    expect(within(idle()).getByRole('button', { name: 'Abort' }).dataset.size).toBe(idleSize);
    expect(idleSize).toBe('sm');
  });

  it('stops after the branch in flight when Abort is pressed, and drops the queued ones', async () => {
    const ids = await seedBatch();
    seedRun({ states: ids.map((id, index) => [id, index === 0 ? 'rebasing' : 'queued', null]) });
    await settle();

    fireEvent.click(screen.getByRole('button', { name: 'Abort' }));
    await settle();

    expect(useAppStore.getState().rebaseAllRuns[sessionId]?.isAborted).toBe(true);
    expect(document.querySelector('[data-rebase-all]')?.textContent).toContain(
      'Stopping after this branch',
    );
  });

  it('lets the behind note leave once a branch is rebased, even while its status is stale', async () => {
    const ids = await seedBatch();
    await waitFor(() => expect(behindOf({ name: 'hl/one' })).toBe('4 behind main'));

    seedRun({ states: ids.map((id, index) => [id, index === 0 ? 'rebased' : 'queued', null]) });
    await settle();

    expect(wordOf({ name: 'hl/one' })).toBe('Rebased');
    expect(behindOf({ name: 'hl/one' })).toBeNull();
    expect(wordOf({ name: 'hl/two' })).toBe('Queued');
  });

  it('names the cause of a failed branch behind its word', async () => {
    const ids = await seedBatch();
    seedRun({
      states: ids.map((id, index) => [
        id,
        index === 0 ? 'failed' : 'queued',
        index === 0 ? 'origin cannot be reached' : null,
      ]),
    });
    await settle();

    fireEvent.click(within(rowOf({ name: 'hl/one' })).getByRole('button', { name: 'Failed' }));
    const card = await screen.findByRole('dialog', { name: 'Failed' });
    expect(card.textContent).toContain('origin cannot be reached');
  });

  it('drops Conflict and Failed once git shows an agent finished the rebase and its turn ended', async () => {
    const ids = await seedBatch();
    seedRun({
      states: ids.map((id, index) => [
        id,
        index === 0 ? 'conflict' : index === 1 ? 'failed' : 'rebased',
        index === 1 ? 'origin cannot be reached' : null,
      ]),
      phase: 'done',
    });
    await settle();
    expect(wordOf({ name: 'hl/one' })).toBe('Rebase stopped');
    expect(wordOf({ name: 'hl/two' })).toBe('Failed');

    stubStoryInvoke({
      worktree_status: () => worktreeStatusOf({ behind: 0 }),
      worktree_remote_url: () => 'git@github.com:harborline/payments-api.git',
      detect_editors: () => [],
    });
    await act(async () => {
      await useAppStore.getState().recheckSessionMounts({ sessionId, reason: 'turn-end' });
    });
    await settle();

    expect(wordOf({ name: 'hl/one' })).toBe('Open');
    expect(wordOf({ name: 'hl/two' })).toBe('Open');
    expect(
      useAppStore.getState().rebaseAllRuns[sessionId]?.branches.map((branch) => branch.state),
    ).toEqual(ids.map(() => 'rebased'));
  });

  it('keeps Conflict on a row while git still shows the rebase in progress', async () => {
    const ids = await seedBatch();
    seedRun({ states: ids.map((id) => [id, 'conflict', null]), phase: 'done' });
    await settle();

    stubStoryInvoke({
      worktree_status: () => worktreeStatusOf({ behind: 0, unmerged: 2, inProgress: 'rebase' }),
      worktree_remote_url: () => 'git@github.com:harborline/payments-api.git',
      detect_editors: () => [],
    });
    await act(async () => {
      await useAppStore.getState().recheckSessionMounts({ sessionId, reason: 'turn-end' });
    });
    await settle();

    expect(wordOf({ name: 'hl/one' })).toBe('Rebase stopped');
  });

  it('offers Dismiss in the line once the batch is done and clears every chip', async () => {
    const ids = await seedBatch();
    seedRun({ states: ids.map((id) => [id, 'rebased', null]), phase: 'done' });
    await settle();

    fireEvent.click(within(rebaseAllHeader()).getByRole('button', { name: 'Dismiss' }));
    await settle();

    expect(useAppStore.getState().rebaseAllRuns[sessionId]).toBeUndefined();
    expect(behindOf({ name: 'hl/two' })).toBe('4 behind main');
  });
});
describe('what the Projects card did, on Branches', () => {
  it('opens the project picker from the head of Branches, with Choose a folder… in it', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    await showOverview();

    const card = within(branches());
    fireEvent.click(card.getByRole('button', { name: 'Mount a project' }));
    const picker = within(await screen.findByRole('dialog', { name: 'Mount a project' }));

    expect(await picker.findByRole('button', { name: 'Mount notify-relay' })).toBeDefined();
    expect(picker.queryByRole('button', { name: 'Mount payments-api' })).toBeNull();
    picker.getByRole('button', { name: 'Choose a folder…' });
    expect(picker.queryByRole('button', { name: /^New branch in/ })).toBeNull();
  });

  it('keeps the picker and offers workspace projects when the folder cannot connect', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    stubStoryInvoke({
      worktree_status: () => worktreeStatusOf({}),
      detect_editors: () => [],
      validate_git_repo: () => {
        throw new Error('folder not found');
      },
    });
    vi.mocked(openDialog).mockResolvedValueOnce('/repos/gone');
    const before = useAppStore.getState().projects.length;
    await showOverview();

    fireEvent.click(screen.getByRole('button', { name: 'Mount a project' }));
    const picker = within(await screen.findByRole('dialog', { name: 'Mount a project' }));
    const choose = await picker.findByRole('button', { name: 'Choose a folder…' });
    await act(async () => fireEvent.click(choose));
    await settle();

    expect(picker.getByRole('alert').textContent).toContain('folder not found');
    picker.getByRole('button', { name: 'Open workspace folders' });
    picker.getByRole('button', { name: 'Mount notify-relay' });
    expect(useAppStore.getState().projects).toHaveLength(before);
  });

  it('offers Rebase all with the number of branches behind when Next does not', async () => {
    seedTwoProjects({ status: worktreeStatusOf({ behind: 3 }) });
    await showLine({ isOffered: true });

    await waitFor(() => expect(rebaseAllHeader().textContent).toContain('2 branches behind'));
    within(rebaseAllHeader()).getByRole('button', { name: /Rebase all/ });
  });

  it('starts one rebase run over both behind branches from Rebase all', async () => {
    seedTwoProjects({ status: worktreeStatusOf({ behind: 3 }) });
    await showLine({ isOffered: true });
    await waitFor(() => rebaseAllHeader());
    const line = rebaseAllHeader();

    stubStoryInvoke({
      worktree_status: () => worktreeStatusOf({ behind: 3 }),
      history_rebase_plan: () => {
        throw new Error('fetch failed');
      },
    });
    fireEvent.click(within(line).getByRole('button', { name: /Rebase all/ }));

    await waitFor(() =>
      expect(
        useAppStore.getState().rebaseAllRuns[sessionId]?.branches.map((branch) => branch.mountId),
      ).toEqual(expect.arrayContaining([mount.mountId, ledgerMount.mountId])),
    );
    expect(useAppStore.getState().rebaseAllRuns[sessionId]?.branches).toHaveLength(2);
    await waitFor(() =>
      expect(useAppStore.getState().rebaseAllRuns[sessionId]?.phase).not.toBe('running'),
    );
  });

  it('leaves the offer to Next when Next holds it, and still tells the progress', async () => {
    seedTwoProjects({ status: worktreeStatusOf({ behind: 3 }) });
    await showOverview();

    await within(screen.getByRole('region', { name: 'Next' })).findByText('Rebase 2 branches');
    expect(document.querySelector('[data-rebase-all]')).toBeNull();

    act(() => seedRun({ states: [[mount.mountId, 'rebasing', null]] }));
    const line = rebaseAllHeader();
    expect(line.textContent).toContain('Rebasing 1 of 1');
    expect(branches().querySelector('[data-branch-row]')?.compareDocumentPosition(line)).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });

  it('draws no Rebase all when only one branch is behind', async () => {
    seed({ status: worktreeStatusOf({ behind: 3 }) });
    await showOverview();

    expect(branches().querySelector('[data-rebase-all]')).toBeNull();
  });

  it('names the reason in the picker when the folder cannot be read', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    stubStoryInvoke({
      worktree_status: () => worktreeStatusOf({}),
      detect_editors: () => [],
      validate_git_repo: () => ({
        isRepo: false,
        rootPath: null,
        resolvedPath: '/repos/locked',
        defaultBranch: null,
        error: null,
        errorKind: 'permission_denied',
      }),
    });
    vi.mocked(openDialog).mockResolvedValueOnce('/repos/locked');
    const before = useAppStore.getState().projects.length;
    await showOverview();

    fireEvent.click(screen.getByRole('button', { name: 'Mount a project' }));
    const picker = within(await screen.findByRole('dialog', { name: 'Mount a project' }));
    const choose = await picker.findByRole('button', { name: 'Choose a folder…' });
    await act(async () => fireEvent.click(choose));
    await settle();

    expect(picker.getByRole('alert').textContent).toContain('Allow access to that folder');
    picker.getByRole('button', { name: 'Open workspace folders' });
    expect(useAppStore.getState().projects).toHaveLength(before);
  });

  it('sends a folder holding several repos to workspace projects instead of adding it', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    stubStoryInvoke({
      worktree_status: () => worktreeStatusOf({}),
      detect_editors: () => [],
      validate_git_repo: () => ({
        isRepo: false,
        rootPath: null,
        resolvedPath: '/repos/harborline',
        defaultBranch: null,
        error: null,
        errorKind: 'not_a_repository',
      }),
      scan_child_repos: () => [
        { name: 'acme-docs', path: '/repos/harborline/acme-docs', defaultBranch: 'main' },
        { name: 'acme-web', path: '/repos/harborline/acme-web', defaultBranch: 'main' },
      ],
    });
    vi.mocked(openDialog).mockResolvedValueOnce('/repos/harborline');
    const before = useAppStore.getState().projects.length;
    await showOverview();

    fireEvent.click(screen.getByRole('button', { name: 'Mount a project' }));
    const picker = within(await screen.findByRole('dialog', { name: 'Mount a project' }));
    const choose = await picker.findByRole('button', { name: 'Choose a folder…' });
    await act(async () => fireEvent.click(choose));
    await settle();

    expect(picker.getByRole('alert').textContent).toContain('several repositories');
    picker.getByRole('button', { name: 'Open workspace folders' });
    expect(useAppStore.getState().projects).toHaveLength(before);
  });

  it('opens the new branch form when the registry action runs', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    await showOverview();

    await act(async () => {
      await runObjectAction({
        target: { kind: 'project', sessionId, projectId: ledgerCore.id },
        actionId: 'project.newBranch',
        env: {
          getState: useAppStore.getState,
          showToast: vi.fn(),
          copyText: vi.fn(async () => undefined),
          origin: 'palette',
          anchorKey: null,
          viewing: null,
        },
      });
    });
    await settle();
    await settle();
    await settle();

    expect(await screen.findByRole('dialog', { name: 'New branch in ledger-core' })).toBeDefined();
  });

  it('offers no project, no task and no rebase on an archived session', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    const archived = {
      ...session,
      archivedAt: brandId<IsoDateTime>({ value: '2026-10-06T10:00:00.000Z' }),
    };
    useAppStore.setState((state) => ({
      sessions: state.sessions.map((entry) => (entry.id === sessionId ? archived : entry)),
    }));
    render(
      <ToastProvider>
        <SessionOverviewPane session={archived} />
      </ToastProvider>,
    );
    await settle();

    expect(screen.queryByRole('button', { name: 'Mount a project' })).toBeNull();
    expect(document.querySelector('[data-rebase-all]')).toBeNull();
    expect(document.querySelector('[data-task-drop="branch"]')).toBeNull();
  });

  it('says at the top when the agents could not be read, and Retry reads them again', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    const openSessionAgents = vi.fn(async () => undefined);
    useAppStore.setState({
      sessionAgentsError: { [sessionId]: 'database is locked' },
      openSessionAgents,
    });
    await showOverview();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(openSessionAgents).toHaveBeenCalledWith({ sessionId });
  });

  it('asks which project a new branch is for when the session holds more than one', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    await showOverview();

    fireEvent.click(screen.getByRole('button', { name: 'New branch' }));
    const choice = await screen.findByRole('dialog', { name: 'New branch in' });
    expect(
      within(choice)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['payments-api', 'ledger-core']);
    fireEvent.click(within(choice).getByRole('button', { name: 'ledger-core' }));

    await screen.findByRole('dialog', { name: 'New branch in ledger-core' });
  });

  it('takes a dropped task on a live branch, and none on a merged one', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    extraMount({ seed: branchOf('merged-one'), state: 'merged', number: 90 });
    await showOverview();

    expect(
      [...document.querySelectorAll<HTMLElement>('[data-task-drop="branch"]')].map((row) => [
        row.dataset.taskProject,
        row.dataset.taskBranch,
      ]),
    ).toEqual(
      expect.arrayContaining([
        [paymentsApi.id, mount.branch],
        [ledgerCore.id, ledgerMount.branch],
      ]),
    );
    expect(document.querySelector('[data-task-branch="hl/merged-one"]')).toBeNull();
  });

  it('opens the task picker of a branch from Search or run, and keeps it out of the menu', async () => {
    seedTwoProjects({ status: worktreeStatusOf({}) });
    await showOverview();
    fireEvent.contextMenu(
      screen.getByRole('button', { name: new RegExp(`^${mount.branch}, payments-api`) }),
    );
    await screen.findByRole('menuitem', { name: /Close branch/ });
    expect(screen.queryByRole('menuitem', { name: /Link a task to this branch/ })).toBeNull();

    act(() => {
      window.dispatchEvent(
        new CustomEvent(mountEventName({ name: MOUNT_PUT_TASK_EVENT, mountId: mount.mountId })),
      );
    });

    expect(await screen.findByRole('dialog', { name: 'Link a task to this branch' })).toBeDefined();
  });
});
