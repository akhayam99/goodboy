// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type {
  IsoDateTime,
  MountId,
  Project,
  ProjectId,
  Session,
  SessionId,
  SessionProjectMount,
  Workspace,
  WorkspaceId,
} from '@goodboy/types';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel', () => ({
  LazyGenericTerminalPanel: () => <div data-testid="terminal-panel" />,
}));

import { TerminalStudio } from './index';
import { forgetTerminalCommand, trackTerminalInput } from '../../commandTracker';
import { brandedId } from '../../../../features/history/testing/brandedId';

const NOW = brandedId<IsoDateTime>({ value: '2026-10-10T09:12:00.000Z' });
const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-1' });
const SESSION_ID = brandedId<SessionId>({ value: 'session-1' });
const PROJECT_ID = brandedId<ProjectId>({ value: 'project-payments' });
const MOUNT_ID = brandedId<MountId>({ value: 'mount-payments' });
const DEV_ID = brandedId<TerminalTabId>({ value: `${SESSION_ID}::t1` });
const SHELL_ID = brandedId<TerminalTabId>({ value: `${SESSION_ID}::t2` });
const WORKSPACE_TAB_ID = brandedId<TerminalTabId>({ value: `ws:${WORKSPACE_ID}::t1` });
const FOLDER = '/mock/harborline';
const TREE = `${FOLDER}/payments-api/.goodboy/worktrees/gb-7k2q9x`;
const OVERRIDES = {
  defaultProviderId: null,
  defaultWorkflowId: null,
  defaultBranchPrefix: null,
  parallelEnabled: null,
  defaultVerbosity: null,
  providerBindings: null,
  taskModels: null,
  roleModels: null,
  parallelAgents: null,
  providerPool: null,
  attributionFooter: null,
  replyVoice: null,
  replyStyleNote: null,
  replyTemplateFixed: null,
  replyTemplateNoChange: null,
  resolveOnGithub: null,
  resolveCommitStyle: null,
  afterMerge: null,
  defaultBranchTemplate: null,
};

const WORKSPACE: Workspace = {
  id: WORKSPACE_ID,
  name: 'Harborline',
  slug: 'harborline',
  overrides: OVERRIDES,
  createdAt: NOW,
  updatedAt: NOW,
};

const PROJECT: Project = {
  id: PROJECT_ID,
  workspaceId: WORKSPACE_ID,
  name: 'payments-api',
  rootPath: `${FOLDER}/payments-api`,
  kind: 'repo',
  baseBranch: 'main',
  overrides: OVERRIDES,
  createdAt: NOW,
  updatedAt: NOW,
};

const SESSION: Session = {
  id: SESSION_ID,
  workspaceId: WORKSPACE_ID,
  goal: 'Round settlement totals to minor units',
  state: { kind: 'idle', lastActivityAt: NOW },
  contextSlots: [],
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
  permissionMode: 'default',
  workflowRuns: [],
  autoRun: false,
  titleUserEdited: true,
  createdAt: NOW,
  updatedAt: NOW,
};

const MOUNT: SessionProjectMount = {
  mountId: MOUNT_ID,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: TREE,
  lastWorktreePath: TREE,
  repoRoot: `${FOLDER}/payments-api`,
  branch: 'hl/fix-duplicate-credit',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

type TabParams = {
  readonly id: TerminalTabId;
  readonly title: string;
};

const sessionTab = ({ id, title }: TabParams): TerminalTab => ({
  id,
  owner: { kind: 'session', sessionId: SESSION_ID },
  title,
  cwd: TREE,
  mountId: MOUNT_ID,
  status: 'running',
  createdAt: 0,
});

const WORKSPACE_TAB: TerminalTab = {
  id: WORKSPACE_TAB_ID,
  owner: { kind: 'workspace', workspaceId: WORKSPACE_ID },
  title: 'shell',
  cwd: FOLDER,
  status: 'running',
  createdAt: 0,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    terminal_open: null,
    terminal_close: null,
    terminal_write: null,
    terminal_snapshot: { lines: [], cols: 80, rows: 24, seq: 0 },
    terminal_list_live: [
      { id: DEV_ID, cwd: TREE, pid: 4100, foregroundPid: 4188, foregroundCommand: 'pnpm dev' },
      { id: SHELL_ID, cwd: TREE, pid: 4110, foregroundPid: 4110 },
      { id: WORKSPACE_TAB_ID, cwd: FOLDER, pid: 4000, foregroundPid: 4000 },
    ],
    db_execute: { rowsAffected: 0 },
    db_select: [],
    monitor_snapshot: { listeners: [], processes: [], takenAt: 0, isPlatformSupported: true },
    process_ledger_list: [],
    monitor_watched_ports: [],
  });
  trackTerminalInput({ terminalId: DEV_ID, data: 'pnpm dev\r' });
  store.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE_ID,
    projects: [PROJECT],
    sessions: [SESSION],
    currentSessionId: SESSION_ID,
    sessionProjectMounts: { [SESSION_ID]: [MOUNT] },
    terminalNames: {},
    terminalFolderOverrides: {},
    terminalTabs: {
      [`ws:${WORKSPACE_ID}`]: [WORKSPACE_TAB],
      [SESSION_ID]: [
        sessionTab({ id: DEV_ID, title: 'dev server' }),
        sessionTab({ id: SHELL_ID, title: 'shell' }),
      ],
    },
    activeTerminalTab: { [SESSION_ID]: DEV_ID },
  });
});

afterEach(() => {
  forgetTerminalCommand({ terminalId: DEV_ID });
  cleanup();
});

const settle = (): Promise<void> =>
  act(() => new Promise<void>((resolve) => window.setTimeout(resolve, 150)));

type StudioParams = {
  readonly terminalId: TerminalTabId;
  readonly worktree: string | null;
};

const mountStudio = async ({ terminalId, worktree }: StudioParams): Promise<void> => {
  render(
    <TerminalStudio
      workspaceId={WORKSPACE_ID}
      terminalId={terminalId}
      sessionId={SESSION_ID}
      worktree={worktree}
      onClose={() => undefined}
    />,
  );
  await settle();
};

const mountSessionStudio = (): Promise<void> =>
  mountStudio({ terminalId: DEV_ID, worktree: `${SESSION_ID}#m:${MOUNT_ID}` });

const titlesOf = (): ReadonlyArray<string> =>
  (store.getState().terminalTabs[SESSION_ID] ?? []).map((tab) => tab.title);

describe('adding a terminal tab', () => {
  it('adds a tab in the folder of the selected worktree from the plus', async () => {
    await mountSessionStudio();

    fireEvent.click(screen.getByRole('button', { name: 'New tab on payments-api' }));
    await settle();

    const added = (store.getState().terminalTabs[SESSION_ID] ?? []).at(-1);
    expect(added?.cwd).toBe(TREE);
    expect(titlesOf()).toHaveLength(3);
  });

  it('opens a workspace terminal from New terminal when the workspace folder is selected', async () => {
    await mountStudio({ terminalId: WORKSPACE_TAB_ID, worktree: null });

    const rail = screen.getByRole('complementary', { name: 'Terminals' });
    fireEvent.click(within(rail).getByRole('button', { name: 'New terminal' }));
    await settle();

    const tabs = store.getState().terminalTabs[`ws:${WORKSPACE_ID}`] ?? [];
    expect(tabs).toHaveLength(2);
    expect(tabs.at(-1)?.cwd).toBe(FOLDER);
  });
});

describe('closing a terminal tab', () => {
  it('closes an idle tab at once without a question', async () => {
    await mountSessionStudio();

    fireEvent.click(screen.getByRole('button', { name: 'Close shell' }));
    await settle();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(titlesOf()).toEqual(['dev server']);
  });

  it('asks before closing a tab that runs a command and Keep leaves it running', async () => {
    await mountSessionStudio();

    fireEvent.click(screen.getByRole('button', { name: 'Close dev server' }));

    expect(await screen.findByText('dev server is running. Close it?')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    await settle();
    expect(screen.queryByText('dev server is running. Close it?')).toBeNull();
    expect(titlesOf()).toEqual(['dev server', 'shell']);
  });

  it('closes the busy tab once Close is confirmed', async () => {
    await mountSessionStudio();

    fireEvent.click(screen.getByRole('button', { name: 'Close dev server' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    await settle();

    expect(titlesOf()).toEqual(['shell']);
  });
});

describe('renaming a terminal tab', () => {
  it('renames on double click and Enter, and Escape drops the draft', async () => {
    await mountSessionStudio();

    fireEvent.doubleClick(screen.getByRole('tab', { name: 'dev server' }));
    const input = screen.getByRole('textbox', { name: 'Rename dev server' });
    fireEvent.change(input, { target: { value: 'api server' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await settle();
    expect(screen.getByRole('tab', { name: 'api server' })).toBeDefined();

    fireEvent.doubleClick(screen.getByRole('tab', { name: 'api server' }));
    const again = screen.getByRole('textbox', { name: 'Rename api server' });
    fireEvent.change(again, { target: { value: 'discarded' } });
    fireEvent.keyDown(again, { key: 'Escape' });

    expect(screen.getByRole('tab', { name: 'api server' })).toBeDefined();
    expect(screen.queryByText('discarded')).toBeNull();
  });
});

describe('the menu of the tab strip', () => {
  it('opens the session of the worktree from Open session', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });
    await mountSessionStudio();

    fireEvent.click(screen.getByRole('button', { name: 'More on payments-api' }));
    expect(screen.getByRole('menuitem', { name: 'Copy worktree path' })).toBeDefined();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open session' }));

    expect(navigate).toHaveBeenCalledWith({
      to: expect.objectContaining({ at: 'session', sessionId: SESSION_ID }),
    });
  });
});
