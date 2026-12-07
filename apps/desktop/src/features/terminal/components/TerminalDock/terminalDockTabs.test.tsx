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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { MonitorSnapshot } from '@goodboy/core/monitoring';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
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
  ledgerCore,
  mountOf,
  paymentsApi,
  sessionOf,
} from '../../../workspace/testing/sessionColumn';
import { brandedId } from '../../../history/testing/brandedId';
import { TerminalDrawer } from '../TerminalDrawer';

const session = sessionOf({ goal: 'Retry the webhook' });
const other = sessionOf({ goal: 'Reconcile the ledger' });

const payments = mountOf({ session, project: paymentsApi });
const ledger = mountOf({ session: other, project: ledgerCore });

const tabOf = ({
  id,
  title,
  sessionId,
  mount,
}: {
  readonly id: string;
  readonly title: string;
  readonly sessionId: typeof session.id;
  readonly mount: typeof payments;
}): TerminalTab => ({
  id: brandedId<TerminalTabId>({ value: id }),
  owner: { kind: 'session', sessionId },
  title,
  cwd: mount.worktreePath,
  mountId: mount.mountId,
  status: 'running',
  createdAt: Date.now() - 125_000,
});

const DEV = tabOf({
  id: `${session.id}::t1`,
  title: 'dev',
  sessionId: session.id,
  mount: payments,
});
const SHELL = tabOf({
  id: `${other.id}::t1`,
  title: 'shell',
  sessionId: other.id,
  mount: ledger,
});

const snapshot: MonitorSnapshot = {
  listeners: [{ port: 5173, address: '127.0.0.1', protocol: 'tcp', pid: 4100 }],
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
};

let store: StoryStore;
const onClose = vi.fn();
let opened: string[];

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  onClose.mockReset();
  opened = [];
  stubStoryInvoke({
    terminal_open: null,
    terminal_write: null,
    terminal_close: null,
    terminal_list_live: [
      { id: DEV.id, cwd: DEV.cwd, pid: 100, foregroundPid: 4100, foregroundCommand: 'pnpm dev' },
      { id: SHELL.id, cwd: SHELL.cwd, pid: 200, foregroundPid: 200, lastExitCode: 1 },
    ],
    monitor_snapshot: () => snapshot,
    process_ledger_list: [],
    monitor_watched_ports: [],
    project_scripts_scan: [],
    worktree_status: () => worktreeStatusOf({}),
    browser_tab_open: ({ args }: { readonly args: { readonly url: string } }) => {
      opened = [...opened, args.url];
      return null;
    },
    browser_tab_rows_list: [],
    browser_workspace_tab_rows_list: [],
    browser_tab_row_save: null,
    browser_tab_list: [],
  });
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [paymentsApi, ledgerCore],
    sessions: [session, other],
    sessionProjectMounts: { [session.id]: [payments], [other.id]: [ledger] },
    terminalTabs: { [session.id]: [DEV], [other.id]: [SHELL] },
    setCurrentSession: async (id) => {
      store.setState({ currentSessionId: id });
    },
  });
  await act(async () => {
    store.getState().navigate({ to: sessionPlace({ sessionId: other.id }) });
  });
  store.getState().openDrawer({
    kind: 'terminal',
    sessionId: session.id,
    payload: { terminalId: DEV.id },
  });
});

afterEach(() => {
  cleanup();
});

const shownId = (): string | null => {
  const entry = selectGridTool({ state: store.getState(), kind: 'terminal' });
  return entry?.kind === 'terminal' ? entry.payload.terminalId : null;
};

const renderDock = () =>
  render(
    <ToastProvider>
      <TerminalDrawer sessionId={session.id} terminalId={DEV.id} onClose={onClose} />
    </ToastProvider>,
  );

describe('each terminal is a tab of the dock', () => {
  it('lists the terminals of every session in one strip and shows the one you pick', async () => {
    renderDock();

    const strip = await screen.findByRole('tablist', { name: 'Terminals' });
    expect(
      (strip.getAttribute('aria-owns') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent),
    ).toEqual(['dev', 'shell']);
    expect(document.querySelectorAll('[data-dock-tool-row]')).toHaveLength(0);

    fireEvent.click(screen.getByRole('tab', { name: 'shell' }));

    expect(shownId()).toBe(SHELL.id);
  });

  it('draws a state dot before each name: running, then the error of the last command', async () => {
    renderDock();
    await screen.findByRole('tablist', { name: 'Terminals' });

    await waitFor(() => screen.getByRole('img', { name: 'Running' }));
    screen.getByRole('img', { name: 'Last command failed, exit 1' });
  });

  it('opens a new terminal in the folder of the page, never in the folder of the tab shown', async () => {
    renderDock();

    fireEvent.click(await screen.findByRole('button', { name: 'New terminal' }));

    const created = store.getState().terminalTabs[other.id] ?? [];
    expect(created.map((tab) => tab.cwd)).toEqual([ledger.worktreePath, ledger.worktreePath]);
    expect(store.getState().terminalTabs[session.id]).toHaveLength(1);
    expect(shownId()).toBe(created[1]?.id);
  });

  it('closes the tab shown by showing its neighbour, and the dock when none is left', async () => {
    renderDock();
    await screen.findByRole('tablist', { name: 'Terminals' });
    fireEvent.click(screen.getByRole('tab', { name: 'shell' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Close shell' }));

    expect(store.getState().terminalTabs[other.id] ?? []).toHaveLength(0);
    expect(shownId()).toBe(DEV.id);
  });
});

describe('closing a terminal that runs a command', () => {
  it('asks first on the close shortcut and keeps the tab until you confirm', async () => {
    renderDock();
    await screen.findByRole('tablist', { name: 'Terminals' });
    await waitFor(() => screen.getByRole('img', { name: 'Running' }));

    await waitFor(() => {
      fireEvent.keyDown(window, { code: 'KeyW', metaKey: true });
      screen.getByText('dev is running. Close it?');
    });
    expect(store.getState().terminalTabs[session.id]).toHaveLength(1);

    const confirm = screen.getByText('dev is running. Close it?').closest('[role="dialog"]');
    if (!(confirm instanceof HTMLElement)) {
      throw new Error('The confirmation is not a dialog.');
    }
    fireEvent.click(within(confirm).getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(store.getState().terminalTabs[session.id] ?? []).toHaveLength(0));
    expect(shownId()).toBe(SHELL.id);
  });
});

describe('the hover on a terminal tab', () => {
  it('names what runs, the folder, the branch, the session and the uptime', async () => {
    renderDock();
    await screen.findByRole('tablist', { name: 'Terminals' });
    await waitFor(() => screen.getByRole('img', { name: 'Running' }));

    fireEvent.pointerEnter(screen.getByRole('tab', { name: 'shell' }));

    const card = await screen.findByTestId('terminal-tab-card', undefined, { timeout: 2000 });
    within(card).getByText('Folder');
    within(card).getByText(ledger.worktreePath);
    within(card).getByText(ledger.branch);
    within(card).getByText('Reconcile the ledger');
    within(card).getByText('2m');
  });

  it('lists the ports of a running terminal and opens one', async () => {
    renderDock();
    await screen.findByRole('tablist', { name: 'Terminals' });
    await waitFor(() => screen.getByRole('img', { name: 'Running' }));

    fireEvent.pointerEnter(screen.getByRole('tab', { name: 'dev' }));

    const card = await screen.findByTestId('terminal-tab-card', undefined, { timeout: 2000 });
    within(card).getByText('pnpm dev');
    await waitFor(() => within(card).getByRole('button', { name: 'Open localhost:5173' }));
    fireEvent.click(within(card).getByRole('button', { name: 'Open localhost:5173' }));

    await waitFor(() => expect(opened).toEqual(['http://localhost:5173']));
  });
});

type StripParams = {
  readonly head: number;
  readonly count: number;
};

const SHELL_COUNTS = [1, 4, 8, 20] as const;
const HEAD_WIDTHS = [240, 480, 900] as const;
const STRIP_CASES = HEAD_WIDTHS.flatMap((head) => SHELL_COUNTS.map((count) => ({ head, count })));

const renderStrip = async ({ head, count }: StripParams): Promise<ReadonlyArray<HTMLElement>> => {
  const shells = Array.from({ length: count - 1 }, (_, index) =>
    tabOf({
      id: `${other.id}::t${index + 2}`,
      title: `shell ${index + 2}`,
      sessionId: other.id,
      mount: ledger,
    }),
  );
  store.setState({ terminalTabs: { [session.id]: [DEV], [other.id]: shells } });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function measure(
    this: HTMLElement,
  ) {
    const width = this.hasAttribute('data-terminal-strip') ? head : 0;
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: width,
      bottom: 0,
      width,
      height: 0,
      toJSON: () => ({}),
    };
  });
  renderDock();
  await screen.findByRole('tablist', { name: 'Terminals' });
  return Array.from(document.querySelectorAll<HTMLElement>('[data-terminal-tab]'));
};

describe('the terminal strip shrinks its tabs like a browser', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(STRIP_CASES)(
    'gives $count shells one even width at $head px, never under the floor, in its own scroller',
    async ({ head, count }) => {
      const tabs = await renderStrip({ head, count });

      expect(tabs).toHaveLength(count);
      expect(new Set(tabs.map((tab) => tab.style.width)).size).toBe(1);
      const width = Number.parseInt(tabs[0]?.style.width ?? '0', 10);
      expect(width).toBeGreaterThanOrEqual(64);
      expect(width).toBeLessThanOrEqual(160);
      const strip = document.querySelector<HTMLElement>('[data-terminal-strip]');
      const scroller = tabs[0]?.closest('.overflow-x-auto') ?? null;
      expect(scroller).not.toBeNull();
      expect(strip?.contains(scroller)).toBe(true);
      expect(strip?.querySelector('[aria-label="Terminal folder"]') ?? null).toBeNull();
    },
  );

  it('keeps the name and a close button on every tab at the floor', async () => {
    const tabs = await renderStrip({ head: 240, count: 20 });

    const last = tabs.at(-1);
    if (last === undefined) {
      throw new Error('the strip shows twenty tabs');
    }
    expect(last.style.width).toBe('64px');
    expect(within(last).getByRole('tab').textContent).toBe('shell 20');
    fireEvent.click(within(last).getByRole('button', { name: 'Close shell 20' }));
    expect((store.getState().terminalTabs[other.id] ?? []).map((tab) => tab.title)).not.toContain(
      'shell 20',
    );
  });

  it('scrolls the selected tab into view when you pick another one', async () => {
    const scrolled: Array<string | null> = [];
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function record(
      this: HTMLElement,
    ) {
      scrolled.push(this.getAttribute('data-terminal-tab'));
    });
    await renderStrip({ head: 240, count: 20 });

    fireEvent.click(screen.getByRole('tab', { name: 'shell 20' }));

    await waitFor(() => expect(scrolled).toContain(`${other.id}::t20`));
  });
});
