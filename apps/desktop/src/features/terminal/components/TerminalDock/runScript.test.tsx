// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    listNudgeEvents: async () => [],
    listArtifactComments: async () => [],
  }),
);
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel', () => ({
  LazyGenericTerminalPanel: () => <div data-testid="terminal-panel" />,
}));

import type { TerminalTabId } from '../../../../shared/types/terminal';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { MonitorSnapshot } from '@goodboy/core/monitoring';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { worktreeStatusOf } from '../../../../test/worktreeStatusOf';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  harborline,
  mountOf,
  paymentsApi,
  sessionOf,
} from '../../../workspace/testing/sessionColumn';
import { TerminalDrawer } from '../TerminalDrawer';

const session = sessionOf({ goal: 'Retry the webhook' });
const payments = mountOf({ session, project: paymentsApi });

const group = {
  source: 'package-json' as const,
  packageName: 'payments-api',
  relDir: '',
  manager: 'pnpm',
  scripts: [
    { name: 'dev', command: 'vite' },
    { name: 'build', command: 'tsc' },
  ],
};

type SnapshotParams = {
  readonly listeners: MonitorSnapshot['listeners'];
};

const snapshotOf = ({ listeners }: SnapshotParams): MonitorSnapshot => ({
  listeners,
  processes: [
    {
      pid: 100,
      ppid: 1,
      pgid: 100,
      name: 'zsh',
      cwd: payments.worktreePath,
      startedAt: 1,
      cpuPercent: 0,
      rssBytes: 0,
      uid: 501,
      argsMasked: 'zsh',
    },
    {
      pid: 4100,
      ppid: 100,
      pgid: 4100,
      name: 'node',
      cwd: payments.worktreePath,
      startedAt: 1,
      cpuPercent: 0,
      rssBytes: 0,
      uid: 501,
      argsMasked: 'node vite',
    },
  ],
  takenAt: 2,
  isPlatformSupported: true,
});

let store: StoryStore;
let opened: string[];
let listeners: MonitorSnapshot['listeners'];
let exitCode: number | null;
let browserTabs: ReadonlyArray<object>;

const liveOf = (): ReadonlyArray<object> =>
  (store.getState().terminalTabs[session.id] ?? []).map((tab) => ({
    id: tab.id,
    cwd: tab.cwd,
    pid: 100,
    foregroundPid: exitCode === null ? 4100 : 100,
    foregroundCommand: exitCode === null ? 'pnpm dev' : null,
    lastExitCode: exitCode,
  }));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  opened = [];
  listeners = [];
  exitCode = null;
  browserTabs = [];
  stubStoryInvoke({
    terminal_open: null,
    terminal_write: null,
    terminal_close: null,
    terminal_list_live: liveOf,
    monitor_snapshot: () => snapshotOf({ listeners }),
    process_ledger_list: [],
    monitor_watched_ports: [],
    project_scripts_scan: [group],
    worktree_status: () => worktreeStatusOf({}),
    browser_tab_open: ({ args }: { readonly args: { readonly url: string } }) => {
      opened = [...opened, args.url];
      return null;
    },
    browser_tab_rows_list: () => browserTabs,
    browser_workspace_tab_rows_list: [],
    browser_tab_row_save: null,
    browser_tab_list: [],
  });
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [paymentsApi],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [payments] },
    terminalTabs: {},
    setCurrentSession: async (id) => {
      store.setState({ currentSessionId: id });
    },
  });
  await act(async () => {
    store.getState().navigate({ to: sessionPlace({ sessionId: session.id }) });
  });
});

afterEach(() => {
  cleanup();
});

type RenderParams = {
  readonly terminalId: TerminalTabId;
};

const renderDock = ({ terminalId }: RenderParams) =>
  render(
    <ToastProvider>
      <TerminalDrawer sessionId={session.id} terminalId={terminalId} onClose={vi.fn()} />
    </ToastProvider>,
  );

type TabParams = {
  readonly id: string;
};

const tabElementOf = ({ id }: TabParams): HTMLElement => {
  const element = document.querySelector(`[data-terminal-tab="${id}"]`);
  if (!(element instanceof HTMLElement)) {
    throw new Error('The tab is not shown.');
  }
  return element;
};

const runDev = async () => {
  const tabId = store.getState().addTerminalTab({
    owner: { kind: 'session', sessionId: session.id },
    cwd: payments.worktreePath,
  });
  store.getState().openDrawer({
    kind: 'terminal',
    sessionId: session.id,
    payload: { terminalId: tabId },
  });
  renderDock({ terminalId: tabId });
  fireEvent.click(await screen.findByRole('button', { name: 'Run a script' }));
  fireEvent.click(await screen.findByRole('option', { name: 'dev' }));
  const runs = Object.entries(store.getState().terminalRuns);
  return runs[0];
};

describe('Run replaces the Scripts menu', () => {
  it('floats in the corner of the terminal body, out of the head, and reserves its room', async () => {
    const tabId = store.getState().addTerminalTab({
      owner: { kind: 'session', sessionId: session.id },
      cwd: payments.worktreePath,
    });
    store.getState().openDrawer({
      kind: 'terminal',
      sessionId: session.id,
      payload: { terminalId: tabId },
    });
    renderDock({ terminalId: tabId });

    const run = await screen.findByRole('button', { name: 'Run a script' });
    const head = document.querySelector('[data-dock-panel-head]');
    const body = document.querySelector('[data-terminal-body]');
    const corner = run.closest('[data-terminal-run]');
    expect(head?.contains(run)).toBe(false);
    expect(body?.contains(run)).toBe(true);
    expect(corner?.className).toContain('absolute');
    expect(corner?.className).toContain('bottom-tight');
    expect(corner?.className).toContain('right-default');
    expect(body?.className).toContain('pb-section');
    expect(run.textContent).toBe('Run');
  });

  it('starts the script in a new terminal and tracks its run', async () => {
    const entry = await runDev();

    expect(entry?.[1]).toMatchObject({
      scriptName: 'dev',
      projectName: paymentsApi.name,
      sessionId: session.id,
      phase: 'waiting',
    });
    const tabs = store.getState().terminalTabs[session.id] ?? [];
    expect(tabs.find((tab) => tab.id === entry?.[0])?.prefill).toBe('vite\r');
  });

  it('opens the first port of the run in the browser', async () => {
    listeners = [{ port: 5173, address: '::1', protocol: 'tcp', pid: 4100 }];
    const entry = await runDev();

    await waitFor(() => expect(opened).toEqual(['http://[::1]:5173']), { timeout: 8000 });
    await waitFor(() =>
      expect(store.getState().terminalRuns[entry?.[0] ?? '']?.phase).toBe('opened'),
    );
    expect(opened).toEqual(['http://[::1]:5173']);
  }, 20000);

  it('opens nothing when its terminal closes while the browser tabs still load', async () => {
    let release = (): void => undefined;
    const loaded = new Promise<ReadonlyArray<object>>((resolve) => {
      release = () => resolve([]);
    });
    stubStoryInvoke({
      terminal_open: null,
      terminal_write: null,
      terminal_close: null,
      terminal_list_live: liveOf,
      monitor_snapshot: () => snapshotOf({ listeners }),
      process_ledger_list: [],
      monitor_watched_ports: [],
      project_scripts_scan: [group],
      worktree_status: () => worktreeStatusOf({}),
      browser_tab_open: ({ args }: { readonly args: { readonly url: string } }) => {
        opened = [...opened, args.url];
        return null;
      },
      browser_tab_rows_list: () => loaded,
      browser_workspace_tab_rows_list: [],
      browser_tab_row_save: null,
      browser_tab_list: [],
    });
    listeners = [{ port: 5173, address: '127.0.0.1', protocol: 'tcp', pid: 4100 }];
    const entry = await runDev();
    const id = entry?.[0] ?? '';
    await waitFor(() => expect(store.getState().terminalRuns[id]?.phase).toBe('opened'), {
      timeout: 8000,
    });

    const tab = (store.getState().terminalTabs[session.id] ?? []).find(
      (candidate) => candidate.id === id,
    );
    if (tab === undefined) {
      throw new Error('The run has no terminal.');
    }
    store.getState().closeTerminalTab({ owner: tab.owner, tabId: tab.id });
    await act(async () => {
      release();
      await loaded;
    });

    expect(opened).toEqual([]);
  }, 20000);

  it('opens nothing when a browser tab is already on that port', async () => {
    browserTabs = [];
    store.setState({
      browserSessionTabs: {
        [session.id]: [
          {
            id: 'tab-1',
            sessionId: session.id,
            projectId: null,
            url: 'http://localhost:5173/checkout',
            title: 'Checkout',
            position: 0,
            createdAt: 1,
            updatedAt: 1,
          },
        ],
      },
    });
    listeners = [{ port: 5173, address: '127.0.0.1', protocol: 'tcp', pid: 4100 }];
    const entry = await runDev();

    await waitFor(
      () => expect(store.getState().terminalRuns[entry?.[0] ?? '']?.phase).toBe('opened'),
      { timeout: 8000 },
    );
    expect(opened).toEqual([]);
  }, 20000);

  it('says on the tab that no port opened within 30 seconds, and opens nothing', async () => {
    const entry = await runDev();
    const id = entry?.[0] ?? '';
    store.getState().startTerminalRun({
      terminalId: id,
      run: {
        scriptName: 'dev',
        projectName: paymentsApi.name,
        sessionId: session.id,
        startedAt: Date.now() - 31_000,
      },
    });

    await screen.findByRole('tablist', { name: 'Terminals' });
    await waitFor(() => screen.getByRole('img', { name: 'Running, no port yet' }), {
      timeout: 8000,
    });
    fireEvent.pointerEnter(tabElementOf({ id }));
    const card = await screen.findByTestId('terminal-tab-card', undefined, { timeout: 2000 });
    within(card).getByText('dev opened no port in 30 seconds');
    expect(opened).toEqual([]);
  }, 20000);

  it('shows the exit code on the tab when the script fails', async () => {
    exitCode = 1;
    const entry = await runDev();
    const id = entry?.[0] ?? '';

    await waitFor(() => expect(store.getState().terminalRuns[id]?.phase).toBe('failed'), {
      timeout: 8000,
    });
    await screen.findByRole('tablist', { name: 'Terminals' });
    fireEvent.pointerEnter(tabElementOf({ id }));
    const card = await screen.findByTestId('terminal-tab-card', undefined, { timeout: 2000 });
    within(card).getByText('dev exited with code 1');
    expect(opened).toEqual([]);
  }, 20000);
});
