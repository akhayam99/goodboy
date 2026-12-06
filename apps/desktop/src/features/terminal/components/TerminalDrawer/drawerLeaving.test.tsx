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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SessionId } from '@goodboy/types';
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
import { toggleTerminalDock } from '../../toggleTerminalDock';
import { TerminalDrawer } from '.';

const session = sessionOf({ goal: 'Retry the webhook' });

const payments = mountOf({ session, project: paymentsApi });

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

const openDrawerOn = (): void => {
  store.getState().openDrawer({
    kind: 'terminal',
    sessionId: session.id,
    payload: { terminalId: TAB.id },
  });
};

describe('leaving the drawer terminal', () => {
  it('stays open while another terminal of its worktree remains, and closes with the last', async () => {
    const second: TerminalTab = {
      ...TAB,
      id: brandedId<TerminalTabId>({ value: `${session.id}::t2` }),
      title: 'dev server',
    };
    store.setState({ terminalTabs: { [session.id]: [TAB, second] } });
    openDrawerOn();
    renderDrawer({ terminalId: TAB.id });
    await screen.findByTestId('terminal-panel');

    act(() => {
      store.getState().closeTerminalTab({ owner: TAB.owner, tabId: TAB.id });
    });
    await screen.findByTestId('terminal-panel');
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      store.getState().closeTerminalTab({ owner: second.owner, tabId: second.id });
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(store.getState().terminalTabs[session.id] ?? []).toEqual([]);
  });

  it('moves the same worktree and tab to the Terminal page from Open full page', async () => {
    openDrawerOn();
    renderDrawer({ terminalId: TAB.id });

    fireEvent.click(await screen.findByRole('button', { name: 'More on payments-api' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Open full page/ }));

    const studio = store.getState().appStudio;
    expect(studio?.kind).toBe('terminal');
    expect(studio?.kind === 'terminal' ? studio.terminalId : null).toBe(TAB.id);
    expect(studio?.kind === 'terminal' ? studio.sessionId : null).toBe(session.id);
    expect(studio?.kind === 'terminal' ? studio.worktree : null).toBe(
      `${session.id}#m:${payments.mountId}`,
    );
  });

  it('says so in place when the mount of its worktree is removed, and keeps the panel open', async () => {
    openDrawerOn();
    renderDrawer({ terminalId: TAB.id });
    await screen.findByTestId('terminal-panel');

    act(() => {
      store.setState({ sessionProjectMounts: { [session.id]: [relay] } });
    });

    const drawer = await screen.findByRole('region', { name: 'Terminal' });
    expect(within(drawer).getByRole('status').textContent).toBe(
      'This worktree was removed, so its terminals ended.',
    );
    expect(store.getState().drawer?.kind).toBe('terminal');
    expect(within(drawer).queryByTestId('terminal-panel')).toBeNull();
  });
});
