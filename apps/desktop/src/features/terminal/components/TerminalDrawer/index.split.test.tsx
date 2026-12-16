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
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PaneNode } from '@goodboy/ui';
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
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  harborline,
  ledgerCore,
  mountOf,
  paymentsApi,
  sessionOf,
} from '../../../workspace/testing/sessionColumn';
import { brandedId } from '../../../history/testing/brandedId';
import { TerminalDrawer } from '.';

const sessionA = sessionOf({ goal: 'Export the payouts' });

const sessionB = sessionOf({ goal: 'Reconcile the ledger' });

const mountA = {
  ...mountOf({ session: sessionA, project: paymentsApi }),
  branch: 'ak/payout-export',
};

const mountB = {
  ...mountOf({ session: sessionB, project: ledgerCore }),
  branch: 'ak/ledger-rounding',
};

const TAB_A: TerminalTab = {
  id: brandedId<TerminalTabId>({ value: `${sessionA.id}::t1` }),
  owner: { kind: 'session', sessionId: sessionA.id },
  title: 'payments-api',
  cwd: mountA.worktreePath,
  mountId: mountA.mountId,
  status: 'running',
  createdAt: 0,
};

const SPLIT: PaneNode = {
  kind: 'split',
  axis: 'row',
  weights: [1, 1],
  children: [
    { kind: 'leaf', id: sessionA.id },
    { kind: 'leaf', id: sessionB.id },
  ],
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type SeedParams = {
  readonly isSplit: boolean;
};

const seed = async ({ isSplit }: SeedParams): Promise<void> => {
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
    projects: [paymentsApi, ledgerCore],
    sessions: isSplit ? [sessionA, sessionB] : [sessionA],
    sessionProjectMounts: isSplit
      ? { [sessionA.id]: [mountA], [sessionB.id]: [mountB] }
      : { [sessionA.id]: [mountA] },
    terminalTabs: { [sessionA.id]: [TAB_A] },
    shellStage: isSplit ? { [harborline.id]: SPLIT } : {},
  });
};

const focus = async (sessionId: SessionId): Promise<void> => {
  await act(async () => {
    store.getState().navigate({ to: sessionPlace({ sessionId }) });
  });
};

const renderDrawer = () =>
  render(
    <ToastProvider>
      <TerminalDrawer sessionId={sessionB.id} terminalId={TAB_A.id} onClose={vi.fn()} />
    </ToastProvider>,
  );

const openPicker = async (): Promise<void> => {
  fireEvent.click(await screen.findByRole('combobox', { name: 'Terminal folder' }));
  await screen.findAllByRole('option');
};

const optionNames = (): ReadonlyArray<string> =>
  screen.getAllByRole('option').map((option) => option.textContent ?? '');

afterEach(() => {
  cleanup();
});

describe('the folder picker of the terminal with two sessions side by side', () => {
  beforeEach(async () => {
    await seed({ isSplit: true });
  });

  it('lists the worktree of the focused cell first and the other cell under its title', async () => {
    await focus(sessionA.id);
    renderDrawer();
    await openPicker();

    const names = optionNames();
    expect(names[0]).toContain('payments-api · ak/payout-export');
    expect(names[1]).toContain('ledger-core · ak/ledger-rounding');
    expect(screen.queryAllByText(sessionB.goal)).not.toHaveLength(0);
    expect(names.at(-1)).toContain('Workspace folder');
  });

  it('reorders the list when the focus moves to the other cell', async () => {
    await focus(sessionA.id);
    renderDrawer();
    await openPicker();
    expect(optionNames()[0]).toContain('payments-api');

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await focus(sessionB.id);
    await openPicker();

    expect(optionNames()[0]).toContain('ledger-core · ak/ledger-rounding');
    expect(optionNames()[1]).toContain('payments-api · ak/payout-export');
  });

  it('opens a tab in the folder of the other cell, owned by that session', async () => {
    await focus(sessionA.id);
    renderDrawer();
    await openPicker();

    act(() => {
      fireEvent.click(screen.getByRole('option', { name: /ledger-core · ak\/ledger-rounding/ }));
    });

    const opened = store.getState().terminalTabs[sessionB.id] ?? [];
    expect(opened.map((tab) => tab.cwd)).toEqual([mountB.worktreePath]);
    expect(store.getState().terminalTabs[sessionA.id]).toHaveLength(1);
  });
});

describe('the folder picker of the terminal with one session', () => {
  it('lists its worktree, its main checkout and the workspace folder', async () => {
    await seed({ isSplit: false });
    await focus(sessionA.id);
    renderDrawer();
    await openPicker();

    expect(optionNames()).toEqual([
      expect.stringContaining('payments-api · ak/payout-export'),
      expect.stringContaining('Main checkout'),
      expect.stringContaining('Workspace folder'),
    ]);
  });
});

describe('the folder picker when the focus moves to a session with no branch', () => {
  const MAIN_TAB: TerminalTab = {
    id: brandedId<TerminalTabId>({ value: `${sessionA.id}::main` }),
    owner: { kind: 'session', sessionId: sessionA.id },
    title: 'payments-api',
    cwd: mountA.repoRoot,
    status: 'running',
    createdAt: 0,
  };

  beforeEach(async () => {
    await seed({ isSplit: true });
    store.setState({
      sessionBranches: { [sessionB.id]: '' },
      sessionProjectMounts: { [sessionA.id]: [mountA], [sessionB.id]: [] },
      terminalTabs: { [sessionA.id]: [TAB_A, MAIN_TAB] },
    });
  });

  it('keeps naming the main checkout on screen and offers the session folder of the focused cell', async () => {
    await focus(sessionB.id);
    render(
      <ToastProvider>
        <TerminalDrawer sessionId={sessionA.id} terminalId={MAIN_TAB.id} onClose={vi.fn()} />
      </ToastProvider>,
    );

    const scope = await screen.findByRole('combobox', { name: 'Terminal folder' });
    expect(within(scope).queryAllByText('Session folder')).toHaveLength(0);

    fireEvent.click(scope);
    await screen.findAllByRole('option');
    expect(optionNames().some((name) => name.includes('Session folder'))).toBe(true);
    const shown = screen.getByRole('option', { name: 'Main checkout' });
    expect(shown.getAttribute('aria-selected')).toBe('true');
  });
});
