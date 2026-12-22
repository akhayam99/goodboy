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
  LazyGenericTerminalPanel: ({ terminalId }: { readonly terminalId: string }) => (
    <div data-testid="terminal-panel" data-shell={terminalId} />
  ),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { DockCellContext } from '@goodboy/ui';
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
import { ToastProvider } from '../../../../shared/components/Toast';
import { EMPTY_DRAWER_GRID } from '../../../../store/slices/drawer/state';
import { dockGridOwner } from '../../../../store/slices/drawer/dockGridWrites';
import {
  harborline,
  mountOf,
  paymentsApi,
  sessionOf,
} from '../../../workspace/testing/sessionColumn';
import { brandedId } from '../../../history/testing/brandedId';
import { TerminalDrawer } from '.';

const session = sessionOf({ goal: 'Retry the webhook' });
const payments = mountOf({ session, project: paymentsApi });

const tabOf = ({
  suffix,
  title,
}: {
  readonly suffix: string;
  readonly title: string;
}): TerminalTab => ({
  id: brandedId<TerminalTabId>({ value: `${session.id}::${suffix}` }),
  owner: { kind: 'session', sessionId: session.id },
  title,
  cwd: payments.worktreePath,
  mountId: payments.mountId,
  status: 'running',
  createdAt: 0,
});

const FIRST = tabOf({ suffix: 't1', title: 'dev' });
const SECOND = tabOf({ suffix: 't2', title: 'logs' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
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
    projects: [paymentsApi],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [payments] },
    terminalTabs: { [session.id]: [FIRST, SECOND] },
    setCurrentSession: async (id) => {
      store.setState({ currentSessionId: id });
    },
  });
  await act(async () => {
    store.getState().navigate({ to: sessionPlace({ sessionId: session.id }) });
  });
});

afterEach(cleanup);

describe('the shells two Terminal panels show on one worktree', () => {
  it('keeps the first panel on its own shell while the second panel holds the active one', async () => {
    act(() => {
      store.getState().openDrawer({
        kind: 'terminal',
        sessionId: session.id,
        payload: { terminalId: FIRST.id },
      });
      dockGridOwner.take({ workspaceId: harborline.id });
      store.setState({
        drawerGrid: {
          ...(store.getState().drawerGrid ?? EMPTY_DRAWER_GRID),
          terminals: {
            terminal: { shells: [FIRST.id], side: null },
            'terminal:2': { shells: [SECOND.id], side: 'right' },
          },
        },
      });
      store.getState().setActiveTerminalTab({ owner: SECOND.owner, tabId: SECOND.id });
    });

    render(
      <ToastProvider>
        <DockCellContext.Provider value="terminal">
          <TerminalDrawer sessionId={session.id} terminalId={FIRST.id} onClose={vi.fn()} />
        </DockCellContext.Provider>
      </ToastProvider>,
    );

    const pane = await screen.findByTestId('terminal-panel');
    expect(pane.getAttribute('data-shell')).toBe(FIRST.id);
  });
});
