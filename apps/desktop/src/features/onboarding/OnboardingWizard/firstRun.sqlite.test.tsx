// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/path', () => ({ homeDir: vi.fn(async () => '/mock') }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ProviderId, WorktreeStatus } from '@goodboy/types';
import { insertWorkspaceWithProjects } from '@goodboy/db';
import { aProject, aWorkspace } from '@goodboy/types/testing';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { mergeWorkspaceOverrides } from '../../../store/slices/overrides/patchWorkspaceOverrides';
import { tauriDatabase } from '../../../shared/lib/db';
import { OPEN_WIZARD_EVENT, hydrateOnboardingFromDb } from '../onboardingSettings';
import { agentHandlers, agentStatus } from './testing/agentHandlers';
import { WIZARD_WINDOW_DECISION } from './wizardWindowDecision';
import { OnboardingWizard } from './index';

const PAYMENTS = '/mock/Code/payments-api';

const WORKTREE = `${PAYMENTS}/.goodboy/worktrees/gb-first`;

const AGENTS = [
  { id: 'anthropic', name: 'Claude', binary: 'claude' },
  { id: 'codex', name: 'Codex', binary: 'codex' },
  { id: 'cursor', name: 'Cursor', binary: 'cursor-agent' },
] as const satisfies ReadonlyArray<{
  readonly id: ProviderId;
  readonly name: string;
  readonly binary: string;
}>;

const OPEN_BUDGET = {
  remainingUsd: null,
  pct: 0,
  exceeded: false,
  overThreshold: false,
  spentUsd: 0,
  capUsd: null,
  thresholdPct: null,
  windowStartMs: 0,
  windowEndMs: 0,
};

const CLEAN: WorktreeStatus = {
  branch: 'goodboy/feat-explain-payments-api-works',
  head: 'a'.repeat(40),
  headSubject: 'Add the export endpoint',
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  mainDistance: { kind: 'known', ahead: 0, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: null,
  inProgress: null,
};

type PathArgs = { readonly path?: string } | undefined;

type CreateArgs = { readonly args?: { readonly branchName?: string } } | undefined;

let store: StoryStore;
let startAutoRuntime: typeof import('../../../store/runtime/auto/startAutoRuntime').startAutoRuntime;
let stopRuntime: () => void = () => undefined;
let branchOnDisk = 'goodboy/first';

beforeAll(async () => {
  store = await importStore();
  ({ startAutoRuntime } = await import('../../../store/runtime/auto/startAutoRuntime'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  WIZARD_WINDOW_DECISION.hasDecided = false;
  await hydrateOnboardingFromDb();
  store.setState({ hydrated: true });
  stubStoryInvoke({
    ...agentHandlers({
      signedIn: ['anthropic', 'codex', 'cursor'],
      claudeVersion: '2.1.321',
      codexVersion: 'codex-cli 0.171.0',
    }),
    refresh_cursor_status: agentStatus({
      id: 'cursor',
      binary: 'cursor-agent',
      version: '2026.10.09',
    }),
    find_code_folders: {
      lookedIn: ['/mock/Code'],
      cut: null,
      folders: [
        {
          path: PAYMENTS,
          lastUsedAt: null,
          repositories: [{ name: 'payments-api', path: PAYMENTS, lastUsedAt: null }],
        },
      ],
    },
    validate_git_repo: (args: PathArgs) => ({
      isRepo: true,
      rootPath: args?.path ?? null,
      resolvedPath: args?.path ?? null,
      defaultBranch: 'main',
      error: null,
      errorKind: null,
    }),
    folder_git_probe: (args: PathArgs) => ({
      path: args?.path ?? null,
      state: 'tracked',
      rootPath: args?.path ?? null,
      branch: 'main',
      commitCount: 12,
      remoteUrl: null,
      hasRemoteBranch: true,
    }),
    repo_identity: { rootCommits: [], remoteUrl: null },
    budget_rule_list: [],
    budget_alerts_list: [],
    workflow_list: [],
    step_def_list: [],
    worktree_list_branch_names: [],
    worktree_repo_default_base_branch: 'main',
    session_dir_exists: false,
    worktree_setup_proposal: null,
    worktree_deps_check: {
      state: 'not-applicable',
      command: null,
      source: null,
      folder: null,
      isFolderLink: false,
      outside: [],
    },
    gh_run: { stdout: '', stderr: '', exitCode: 1 },
    worktree_create: (payload: CreateArgs) => {
      branchOnDisk = payload?.args?.branchName ?? 'goodboy/first';
      return {
        worktreePath: WORKTREE,
        branchName: branchOnDisk,
        slug: 'gb-first',
        reused: false,
      };
    },
    worktree_branch: () => branchOnDisk,
    worktree_inspect: {
      kind: 'registered',
      path: WORKTREE,
      isMain: false,
      isLocked: false,
      lockReason: null,
    },
    check_provider_budget: OPEN_BUDGET,
    worktree_status: CLEAN,
    worktree_git_dir: `${PAYMENTS}/.git/worktrees/gb-first`,
    worktree_git_common_dir: `${PAYMENTS}/.git`,
    permission_rule_list: [],
    turn_delivery_lookup: null,
    turn_spawn: 'run-first',
  });
  stopRuntime = await startAutoRuntime({ isMain: true, tickMs: 20 });
});

afterEach(() => {
  stopRuntime();
  cleanup();
});

type PressParams = {
  readonly name: RegExp;
};

const press = async ({ name }: PressParams) =>
  fireEvent.click(await screen.findByRole('button', { name }));

const spawned = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([command]) => command === 'turn_spawn')
    .map(([, payload]) => payload);

describe('the first task on the real store', () => {
  it.each(AGENTS)('reaches $name, read only, with the task as written', async (agent) => {
    render(
      <ToastProvider>
        <OnboardingWizard />
      </ToastProvider>,
    );
    await act(async () => undefined);
    await press({ name: new RegExp(`^${agent.name}`) });
    await press({ name: /^Use Payments api/ });
    fireEvent.click(await screen.findByRole('radio', { name: /Explain how payments-api works/ }));
    await press({ name: /^Start/ });

    await waitFor(() => expect(spawned()).toHaveLength(1), { timeout: 8000 });
    expect(spawned()[0]).toEqual({
      args: expect.objectContaining({
        provider: agent.id,
        binary: agent.binary,
        permissionMode: 'plan',
        workingDir: WORKTREE,
        prompt: expect.stringContaining('Explain how payments-api works. Change nothing.'),
      }),
    });
    expect(screen.queryByRole('dialog', { name: 'Goodboy setup' })).toBeNull();
  });

  it('starts a task that changes code with write access, on the agent that works first', async () => {
    render(
      <ToastProvider>
        <OnboardingWizard />
      </ToastProvider>,
    );
    await act(async () => undefined);
    await press({ name: /^Codex/ });
    await press({ name: /^Use Payments api/ });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Your task' }), {
      target: { value: 'Retry failed payouts with backoff' },
    });
    await press({ name: /^Start/ });

    await waitFor(() => expect(spawned()).toHaveLength(1), { timeout: 8000 });
    expect(spawned()[0]).toEqual({
      args: expect.objectContaining({
        provider: 'codex',
        permissionMode: 'bypassPermissions',
        prompt: expect.stringContaining('Retry failed payouts with backoff'),
      }),
    });
  });

  const reopenOn = async ({ overrides }: { readonly overrides: Record<string, unknown> }) => {
    const workspace = aWorkspace({ name: 'Northwind' });
    const project = aProject({
      workspaceId: workspace.id,
      name: 'payments-api',
      rootPath: PAYMENTS,
      kind: 'repo',
    });
    await insertWorkspaceWithProjects({
      db: tauriDatabase,
      workspace,
      projects: [project],
      settings: [{ key: 'agents.default', value: 'anthropic' }],
      projectValues: [],
    });
    store.setState({
      workspaces: [workspace],
      projects: [project],
      currentWorkspaceId: workspace.id,
      workspaceOverrides: {
        [workspace.id]: mergeWorkspaceOverrides({ base: undefined, patch: overrides }),
      },
    });
    render(
      <ToastProvider>
        <OnboardingWizard />
      </ToastProvider>,
    );
    act(() => {
      window.dispatchEvent(new Event(OPEN_WIZARD_EVENT));
    });
    await act(async () => undefined);
  };

  const startExplain = async () => {
    fireEvent.click(await screen.findByRole('radio', { name: /Explain how payments-api works/ }));
    await press({ name: /^Start/ });
    await waitFor(() => expect(spawned()).toHaveLength(1), { timeout: 8000 });
  };

  it('names the agent of the workspace, and that one gets the task', async () => {
    await reopenOn({ overrides: { defaultProviderId: 'codex' } });

    await screen.findByText('Codex is ready');
    await startExplain();
    expect(spawned()[0]).toEqual({ args: expect.objectContaining({ provider: 'codex' }) });
  });

  it('puts another pick first in the order of the workspace, and that one gets the task', async () => {
    await reopenOn({
      overrides: {
        defaultProviderId: 'codex',
        providerPool: [
          { id: 'codex', state: 'on' },
          { id: 'cursor', state: 'backup' },
        ],
      },
    });

    await screen.findByText('Codex is ready');
    await press({ name: /^Change the agent/ });
    await press({ name: /^Cursor/ });
    await screen.findByText('Cursor is ready');
    await startExplain();
    expect(spawned()[0]).toEqual({ args: expect.objectContaining({ provider: 'cursor' }) });
  });
});
