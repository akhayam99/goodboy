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
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel', () => ({
  LazyGenericTerminalPanel: () => <div data-testid="terminal-panel" />,
}));

import type { ContextType } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SessionId } from '@goodboy/types';
import { DockCellContext, DockPanelHostContext } from '@goodboy/ui';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { worktreeStatusOf } from '../../../../test/worktreeStatusOf';
import { BOARD_PLACE, sessionPlace } from '../../../../store/slices/navigation/place';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';
import { registerShortcut } from '../../../../shared/keyboard/dispatcher';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  harborline,
  ledgerCore,
  mountOf,
  notifyRelay,
  paymentsApi,
  sessionOf,
} from '../../../workspace/testing/sessionColumn';
import { brandedId } from '../../../history/testing/brandedId';
import {
  terminalOwnerKey,
  workspaceTerminalOwner,
} from '../../../../store/slices/terminal/terminalOwner';
import { dockGridOwner } from '../../../../store/slices/drawer/dockGridWrites';
import { toggleTerminalDock } from '../../toggleTerminalDock';
import { terminalPanelsOf } from '../../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { TerminalDrawer } from '.';

const session = sessionOf({ goal: 'Retry the webhook' });

const payments = mountOf({ session, project: paymentsApi });

const SECOND_ID = brandedId<TerminalTabId>({ value: `${session.id}::t2` });

const relay = mountOf({ session, project: notifyRelay });

const TAB: TerminalTab = {
  id: brandedId<TerminalTabId>({ value: `${session.id}::t1` }),
  owner: { kind: 'session', sessionId: session.id },
  title: 'payments-api',
  cwd: payments.worktreePath,
  mountId: payments.mountId,
  status: 'running',
  createdAt: 0,
};

let store: StoryStore;
const stops: Array<() => void> = [];
const onClose = vi.fn();

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  onClose.mockReset();
  stubStoryInvoke({
    terminal_open: null,
    terminal_write: null,
    terminal_list_live: [],
    terminal_close: null,
    monitor_snapshot: { listeners: [], processes: [], takenAt: 0, isPlatformSupported: true },
    process_ledger_list: [],
    monitor_watched_ports: [],
    project_scripts_scan: [],
    worktree_status: () => worktreeStatusOf({}),
  });
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [paymentsApi, ledgerCore, notifyRelay],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [payments, relay] },
    terminalTabs: { [session.id]: [TAB] },
    setCurrentSession: async (id: SessionId | null) => {
      store.setState({ currentSessionId: id });
    },
  });
  await act(async () => {
    store.getState().navigate({ to: sessionPlace({ sessionId: session.id }) });
  });
});

afterEach(() => {
  while (stops.length > 0) {
    stops.pop()?.();
  }
  cleanup();
});

type RenderParams = {
  readonly terminalId: TerminalTabId;
};

const renderDrawer = ({ terminalId }: RenderParams) =>
  render(
    <ToastProvider>
      <TerminalDrawer sessionId={session.id} terminalId={terminalId} onClose={onClose} />
    </ToastProvider>,
  );

const shownTerminal = (): TerminalTab | null => {
  const state = store.getState();
  const entry = selectGridTool({ state, kind: 'terminal' });
  if (entry?.kind !== 'terminal') {
    return null;
  }
  return (
    (state.terminalTabs[session.id] ?? []).find((tab) => tab.id === entry.payload.terminalId) ??
    null
  );
};

describe('one scope per track', () => {
  it('names the branch and the folder in the foot, and lists each mounted project in the menu', async () => {
    renderDrawer({ terminalId: TAB.id });

    const scope = await screen.findByRole('combobox', { name: 'Terminal folder' });
    expect(screen.queryByRole('tablist', { name: 'Worktrees' })).toBeNull();
    expect(scope.closest('[data-dock-panel-head]')).toBeNull();
    expect(scope.closest('[data-terminal-foot]')).not.toBeNull();
    expect(document.querySelectorAll('[data-dock-tool-row]')).toHaveLength(0);
    within(scope).getByText(session.id);
    expect(within(scope).queryByText(payments.branch)).toBeNull();

    fireEvent.click(scope);
    await screen.findByRole('option', { name: /^payments-api · goodboy[/]/ });
    screen.getByRole('option', { name: /^notify-relay · goodboy[/]/ });
  });

  it('opens the shell of a track on its first pick and reuses it after', async () => {
    renderDrawer({ terminalId: TAB.id });
    const scope = await screen.findByRole('combobox', { name: 'Terminal folder' });

    fireEvent.click(scope);
    act(() => {
      fireEvent.click(screen.getByRole('option', { name: /^notify-relay · goodboy[/]/ }));
    });
    const opened = shownTerminal();
    expect(opened?.cwd).toBe(relay.worktreePath);
    expect(store.getState().terminalTabs[session.id]).toHaveLength(2);

    fireEvent.click(await screen.findByRole('combobox', { name: 'Terminal folder' }));
    act(() => {
      fireEvent.click(screen.getByRole('option', { name: /^payments-api · goodboy[/]/ }));
    });
    expect(shownTerminal()?.id).toBe(TAB.id);
    expect(store.getState().terminalTabs[session.id]).toHaveLength(2);
  });
});

type DockPanelHost = NonNullable<ContextType<typeof DockPanelHostContext>>;

const hostOf = (overrides: Partial<DockPanelHost> = {}): DockPanelHost => ({
  placesOf: () => [
    { side: 'right', isCurrent: true, target: { at: 'page' } },
    { side: 'bottom', isCurrent: false, target: { at: 'bottom', index: 0 } },
  ],
  isYielded: false,
  isMaximized: false,
  isHandedOver: false,
  onMove: vi.fn(),
  onMaximize: vi.fn(),
  onRestore: vi.fn(),
  ...overrides,
});

const renderDocked = ({ host }: { readonly host: DockPanelHost }) =>
  render(
    <ToastProvider>
      <DockPanelHostContext.Provider value={host}>
        <DockCellContext.Provider value="terminal">
          <TerminalDrawer sessionId={session.id} terminalId={TAB.id} onClose={onClose} />
        </DockCellContext.Provider>
      </DockPanelHostContext.Provider>
    </ToastProvider>,
  );

const headOf = async (): Promise<HTMLElement> =>
  waitFor(() => {
    const found = document.querySelector<HTMLElement>('[data-drawer-header-row]');
    if (found === null) {
      throw new Error('The terminal draws no head.');
    }
    return found;
  });

const footOf = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('[data-terminal-foot]');
  if (found === null) {
    throw new Error('The terminal draws no foot.');
  }
  return found;
};

describe('the head of a docked terminal', () => {
  it('moves the dock and maximizes from More, with no key of its own in the row', async () => {
    const host = hostOf();
    renderDocked({ host });

    const head = await headOf();
    expect(within(head).queryByRole('button', { name: /^Move/ })).toBeNull();
    expect(within(head).queryByRole('button', { name: 'Maximize' })).toBeNull();
    expect(within(head).queryByRole('button', { name: 'Run a script' })).toBeNull();
    expect(within(head).queryAllByRole('button', { name: /^More/ })).toHaveLength(1);

    fireEvent.click(within(head).getByRole('button', { name: 'More on payments-api' }));
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /Maximize/ }));
    expect(host.onMaximize).toHaveBeenCalledWith({ key: 'terminal' });

    fireEvent.click(within(head).getByRole('button', { name: 'More on payments-api' }));
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Move' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Bottom' }));
    expect(host.onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'panel',
      target: { at: 'bottom', index: 0 },
      isKeyboard: true,
    });
  });

  it('splits the shell into a new panel from More, only when the panel holds two shells', async () => {
    renderDocked({ host: hostOf() });
    const head = await headOf();
    fireEvent.click(within(head).getByRole('button', { name: 'More on payments-api' }));
    expect(within(screen.getByRole('menu')).queryByRole('menuitem', { name: /Split/ })).toBeNull();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    act(() => {
      store.setState({
        terminalTabs: { [session.id]: [TAB, { ...TAB, id: SECOND_ID, title: 'logs' }] },
      });
      store.getState().openDrawer({
        kind: 'terminal',
        sessionId: session.id,
        payload: { terminalId: TAB.id },
      });
      dockGridOwner.take({ workspaceId: harborline.id });
    });
    fireEvent.click(await within(head).findByRole('button', { name: 'More on payments-api' }));
    fireEvent.click(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Split right' }),
    );

    await waitFor(() =>
      expect(
        terminalPanelsOf({ grid: store.getState().drawerGrid }).map((panel) => panel.key),
      ).toEqual(['terminal', 'terminal:2']),
    );
  });

  it('offers Restore and no move while the panel is maximized', async () => {
    const host = hostOf({ isMaximized: true, isYielded: true });
    renderDocked({ host });

    const head = await headOf();
    fireEvent.click(within(head).getByRole('button', { name: 'More on payments-api' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).queryByRole('menuitem', { name: /Maximize|Move/ })).toBeNull();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Restore/ }));
    expect(host.onRestore).toHaveBeenCalledTimes(1);
  });

  it('keeps the folder out of the head: the foot names the last segment and the full name stays in its tooltip', async () => {
    renderDocked({ host: hostOf() });

    const head = await headOf();
    expect(within(head).queryByRole('combobox', { name: 'Terminal folder' })).toBeNull();
    within(head).getByRole('tab', { name: /payments-api/ });
    within(head).getByRole('button', { name: 'New terminal' });
    const scope = within(footOf()).getByRole('combobox', { name: 'Terminal folder' });
    fireEvent.focusIn(scope);
    const tip = await screen.findByRole('tooltip', {}, { timeout: 3000 });
    expect(tip.textContent).toContain(`${payments.branch}`);
    expect(tip.textContent).toContain('payments-api');
    expect(scope.getAttribute('aria-describedby')).toBe(tip.id);
  });
});

describe('the foot of a terminal', () => {
  it('holds the folder at the left and Run at the right in one row', async () => {
    renderDocked({ host: hostOf() });
    const run = await screen.findByRole('button', { name: 'Run a script' });

    const foot = footOf();
    const scope = within(foot).getByRole('combobox', { name: 'Terminal folder' });
    expect(foot.contains(run)).toBe(true);
    expect(scope.compareDocumentPosition(run) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(screen.getAllByRole('combobox', { name: 'Terminal folder' })).toHaveLength(1);
  });

  it('stays when Run has nothing to run', async () => {
    const owner = workspaceTerminalOwner({ workspaceId: harborline.id });
    const notes: TerminalTab = {
      id: brandedId<TerminalTabId>({ value: 'workspace::t1' }),
      owner,
      title: 'shell',
      cwd: '/tmp/harborline-notes',
      status: 'running',
      createdAt: 0,
    };
    store.setState({ terminalTabs: { [terminalOwnerKey({ owner })]: [notes] } });
    render(
      <ToastProvider>
        <TerminalDrawer sessionId={null} terminalId={notes.id} onClose={onClose} />
      </ToastProvider>,
    );

    const scope = await screen.findByRole('combobox', { name: 'Terminal folder' });
    expect(screen.queryByRole('button', { name: 'Run a script' })).toBeNull();
    expect(scope.closest('[data-terminal-foot]')).not.toBeNull();
  });
});

describe('the terminal of a session', () => {
  it('opens on the key with no Open on desk in its head, since the page splits by itself', async () => {
    stops.push(
      registerShortcut('terminal.studio', () =>
        toggleTerminalDock({ isToggle: true, shouldFocusFirst: true }),
      ),
    );

    act(() => {
      pressShortcut({ id: 'terminal.studio' });
    });

    const shown = shownTerminal();
    expect(shown).not.toBeNull();

    renderDrawer({ terminalId: shown?.id ?? TAB.id });

    expect(screen.queryByRole('button', { name: 'Open on desk' })).toBeNull();
  });

  it('keeps its head to the folder, More and Close', async () => {
    renderDrawer({ terminalId: TAB.id });

    const head = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-drawer-header-row]');
      if (found === null) {
        throw new Error('The terminal draws no head.');
      }
      return found;
    });
    within(head).getByRole('button', { name: 'Close' });
    fireEvent.click(within(head).getByRole('button', { name: 'More on payments-api' }));

    within(screen.getByRole('menu')).getByRole('menuitem', { name: /Copy path/ });
  });
});

describe('the page moves, the terminal stays', () => {
  const other = sessionOf({ goal: 'Reconcile the ledger' });

  const otherMount = mountOf({ session: other, project: ledgerCore });

  const seedOther = (): void => {
    store.setState({
      sessions: [session, other],
      sessionProjectMounts: { [session.id]: [payments, relay], [other.id]: [otherMount] },
    });
  };

  it('keeps the shell you read when the page changes to the Board or to another session', async () => {
    seedOther();
    store.getState().openDrawer({
      kind: 'terminal',
      sessionId: session.id,
      payload: { terminalId: TAB.id },
    });

    await act(async () => {
      store.getState().navigate({ to: BOARD_PLACE });
    });
    expect(shownTerminal()?.id).toBe(TAB.id);

    await act(async () => {
      store.getState().navigate({ to: sessionPlace({ sessionId: other.id }) });
    });
    expect(shownTerminal()?.id).toBe(TAB.id);
    expect(store.getState().terminalTabs[other.id] ?? []).toHaveLength(0);
  });

  it('opens the new terminal in the folder of the page and shows it', async () => {
    seedOther();
    store.getState().openDrawer({
      kind: 'terminal',
      sessionId: session.id,
      payload: { terminalId: TAB.id },
    });
    await act(async () => {
      store.getState().navigate({ to: sessionPlace({ sessionId: other.id }) });
    });
    renderDrawer({ terminalId: TAB.id });

    fireEvent.click(await screen.findByRole('button', { name: 'New terminal' }));

    const opened = store.getState().terminalTabs[other.id] ?? [];
    expect(opened.map((tab) => tab.cwd)).toEqual([otherMount.worktreePath]);
    expect(store.getState().terminalTabs[session.id]).toHaveLength(1);
    const entry = selectGridTool({ state: store.getState(), kind: 'terminal' });
    expect(entry?.kind === 'terminal' ? entry.payload.terminalId : null).toBe(opened[0]?.id);
  });
});

describe('a shell that ends with an error', () => {
  it('stays with its output and Restart', async () => {
    renderDrawer({ terminalId: TAB.id });
    await screen.findByTestId('terminal-panel');

    act(() => {
      store.getState().setTerminalTabStatus({ owner: TAB.owner, tabId: TAB.id, status: 'exited' });
    });

    expect(onClose).not.toHaveBeenCalled();
    screen.getByTestId('terminal-panel');
    screen.getByRole('img', { name: 'Exited' });

    fireEvent.click(screen.getByRole('button', { name: 'Restart payments-api' }));

    await waitFor(() =>
      expect((store.getState().terminalTabs[session.id] ?? []).map((tab) => tab.id)).not.toContain(
        TAB.id,
      ),
    );
    expect(store.getState().terminalTabs[session.id]?.map((tab) => tab.cwd)).toEqual([
      payments.worktreePath,
    ]);
    expect(onClose).not.toHaveBeenCalled();
  });
});
