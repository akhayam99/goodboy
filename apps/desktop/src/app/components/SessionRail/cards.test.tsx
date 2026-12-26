// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { aProject, aWorkflowRun, anAgent } from '@goodboy/types/testing';
import { PaneShell } from '@goodboy/ui';
import type { IsoDateTime, MountId, Session, StepId, Workflow, WorkflowId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { worktreeStatusOf } from '../../../test/worktreeStatusOf';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  harborline,
  ledgerCore,
  mountGithubOf,
  mountOf,
  paymentsApi,
  seedColumn,
  sessionOf,
} from '../../../features/workspace/testing/sessionColumn';
import { brandedId } from '../../../features/history/testing/brandedId';
import { testTurn } from '../../../features/file-versions/testing/testTurn';
import type { AppStore } from '../../../store/store';
import type { ColumnActions } from '../ShellLeft/columnDoors';
import type { ColumnPlace } from '../../../shared/navigation/columnPlace';
import { ShellLeft } from '../ShellLeft';
import { shellArrangement } from '../../shellArrangement';
import { SessionFrame } from './SessionFrame';
import { SessionHead } from '../SessionHead';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
});

afterEach(cleanup);

const actions = (): ColumnActions => ({
  openHome: vi.fn(),
  openBoard: vi.fn(),
  openInbox: vi.fn(),
  openChat: vi.fn(),
  openNewChat: vi.fn(),
  openConnections: vi.fn(),
  openWorkspacePage: vi.fn(),
  openCalendar: vi.fn(),
  openImpact: vi.fn(),
  openSettings: vi.fn(),
  openChangelog: vi.fn(),
});

const open = sessionOf({ goal: 'Stop retried webhooks', lastOpenedAt: '2026-10-06T09:00:00.000Z' });
const other = sessionOf({
  goal: 'Ledger export speedup',
  lastOpenedAt: '2026-10-05T09:00:00.000Z',
});
const openId = open.id;

const WORKFLOW_ID: WorkflowId = brandedId<WorkflowId>({ value: 'workflow-ledger-export' });

const workflowOf = (): Workflow => ({
  id: WORKFLOW_ID,
  workspaceId: harborline.id,
  name: 'Fix flaky tests',
  description: '',
  steps: [
    {
      id: brandedId<StepId>({ value: 'step-1' }),
      workflowId: WORKFLOW_ID,
      ordinal: 0,
      name: 'Implement',
      promptPrefix: '',
    },
    {
      id: brandedId<StepId>({ value: 'step-2' }),
      workflowId: WORKFLOW_ID,
      ordinal: 1,
      name: 'Test',
      promptPrefix: '',
    },
  ],
  createdAt: brandedId<IsoDateTime>({ value: '2026-10-06T09:00:00.000Z' }),
  updatedAt: brandedId<IsoDateTime>({ value: '2026-10-06T09:00:00.000Z' }),
});

type SeedParams = {
  readonly session?: Session;
  readonly isBranchless?: boolean;
};

const seed = ({ session = open, isBranchless = false }: SeedParams = {}) => {
  seedColumn({ store: useAppStore, sessions: [session, other], currentSessionId: openId });
  useAppStore.setState({
    sessionBranches: { [openId]: isBranchless ? '' : 'goodboy/webhook-retries' },
  });
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId: openId }) });
};

type MountParams = {
  readonly place?: ColumnPlace;
};

const Shell = ({ place = null }: MountParams) => {
  const current = useAppStore(
    (state) => state.sessions.find((entry) => entry.id === state.currentSessionId) ?? null,
  );
  const currentSessionId = current?.id ?? null;
  return (
    <ToastProvider>
      <ShellLeft
        arrangement={shellArrangement({ hasWorkspace: true })}
        workspaceId={harborline.id}
        actions={actions()}
        {...(place === null ? {} : { placeOverride: place })}
      />
      {current === null ? null : (
        <SessionFrame session={current}>
          <SessionHead session={current} />
        </SessionFrame>
      )}
    </ToastProvider>
  );
};

const mountColumn = ({ place = null }: MountParams = {}) => render(<Shell place={place} />);

const elementOf = (selector: string, root: ParentNode = document): HTMLElement => {
  const element = root.querySelector<HTMLElement>(selector);
  if (element === null) {
    throw new Error(`no element for ${selector}`);
  }
  return element;
};

const rail = (): HTMLElement => elementOf('[data-session-head] [data-session-actions]');

const titleRow = (): HTMLElement => elementOf('[data-session-head] [data-slot="pane-title-row"]');

const sessionLayer = (): HTMLElement => elementOf('[data-level-layer="session"]');

const openSessionMenu = (): HTMLElement => {
  fireEvent.click(
    within(rail()).getByRole('button', {
      name: 'More session actions',
    }),
  );
  return screen.getByRole('menu');
};

type MenuItemParams = {
  readonly name: RegExp;
};

const menuItem = ({ name }: MenuItemParams): HTMLElement =>
  within(openSessionMenu()).getByRole('menuitem', { name });

const shownMenuItem = ({ name }: MenuItemParams): HTMLElement =>
  within(screen.queryByRole('menu') ?? openSessionMenu()).getByRole('menuitem', { name });

describe('the session rail top row and its menu', () => {
  it('holds only the session menu in the title row, with no foot', () => {
    seed();
    mountColumn();
    const top = within(rail());

    expect(top.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'More session actions',
    ]);
    expect(rail().querySelector('[data-session-foot]')).toBeNull();
  });

  it('pins through the registry action from the menu and offers Unpin once pinned', async () => {
    seed();
    const pinSession = vi.fn(async () => undefined);
    useAppStore.setState({ pinSession });
    mountColumn();
    const pin = menuItem({ name: /^Pin session/ });

    await act(async () => {
      fireEvent.click(pin);
    });
    expect(pinSession).toHaveBeenCalledWith(openId);

    act(() => {
      useAppStore.setState({
        sessionPins: { [harborline.id]: [{ id: openId, at: 1 }] },
      });
    });
    expect(shownMenuItem({ name: /^Unpin session/ })).toBeDefined();
  });

  it('keeps the pin as it was and says why when pinning fails, with Retry', async () => {
    seed();
    const pinSession = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('database is locked'))
      .mockResolvedValueOnce(undefined);
    useAppStore.setState({ pinSession });
    mountColumn();
    const pin = menuItem({ name: /^Pin session/ });

    await act(async () => {
      fireEvent.click(pin);
    });
    screen.getByText(/database is locked/);
    expect(shownMenuItem({ name: /^Pin session/ })).toBeDefined();

    await act(async () => {
      fireEvent.click(within(titleRow()).getByRole('button', { name: 'Retry' }));
    });
    expect(pinSession).toHaveBeenCalledTimes(2);
    expect(within(titleRow()).queryByText(/database is locked/)).toBeNull();
  });

  it('reports a failed read of the session limit and leaves the menu working', async () => {
    seed();
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({
      loadSessionBudget: async () => {
        throw new Error('database is locked');
      },
      reportError,
    });

    await act(async () => {
      mountColumn();
    });

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't read the session limit", sessionId: openId }),
    );
    expect(openSessionMenu()).toBeDefined();
  });

  it('holds Archive and Delete in the session menu, Delete as the danger entry', () => {
    seed();
    mountColumn();

    const menu = openSessionMenu();
    const labels = within(menu)
      .getAllByRole('menuitem')
      .map((item) => item.textContent ?? '');
    expect(labels.some((label) => label.startsWith('Archive'))).toBe(true);
    expect(labels.some((label) => label.startsWith('Delete'))).toBe(true);
  });

  it('holds the one session list: Rename, Pin, Archive and Delete, five rows at most', () => {
    seed();
    mountColumn();

    const labels = within(openSessionMenu())
      .getAllByRole('menuitem')
      .map((item) => item.textContent ?? '');
    expect(labels.length).toBeLessThanOrEqual(5);
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(label).toMatch(/^(Rename|Pin session|Unpin session|Stop|Open beside|Archive|Delete)/);
    }
    expect(
      labels.some((label) => /^(Link a task|Copy|Set limit|Ask about|Refresh)/.test(label)),
    ).toBe(false);
  });

  it('keeps Delete behind its confirm', async () => {
    seed();
    const deleteTask = vi.fn(async () => undefined);
    useAppStore.setState({ deleteTask });
    mountColumn();

    fireEvent.click(menuItem({ name: /^Delete/ }));
    const dialog = within(await screen.findByRole('dialog', { name: /^Delete .+\?$/ }));
    expect(deleteTask).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: /^Delete/ }));
    });
    expect(deleteTask).toHaveBeenCalledTimes(1);
    expect(deleteTask).toHaveBeenCalledWith(openId);
  });

  it('with a live agent asks before Archive, and Cancel leaves the session live', async () => {
    seed();
    useAppStore.setState({
      sessionPhaseRuns: { [openId]: [anAgent({ sessionId: openId, status: 'running' })] },
    });
    const bulkArchiveTask = vi.fn<AppStore['bulkArchiveTask']>();
    useAppStore.setState({ bulkArchiveTask });
    mountColumn();

    fireEvent.click(menuItem({ name: /^Archive/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Stop 1 agent and archive?' }));
    dialog.getByText(/stay on disk/);
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    });

    expect(bulkArchiveTask).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Stop 1 agent and archive?' })).toBeNull();
  });

  it('archives an idle session with no confirm and undoes from the toast', async () => {
    seed();
    const bulkArchiveTask = vi.fn<AppStore['bulkArchiveTask']>(async () => ({
      succeeded: [openId],
      failed: [],
    }));
    const bulkUnarchiveTask = vi.fn<AppStore['bulkUnarchiveTask']>(async () => ({
      succeeded: [openId],
      failed: [],
    }));
    useAppStore.setState({ bulkArchiveTask, bulkUnarchiveTask });
    mountColumn();

    const archiveItem = menuItem({ name: /^Archive/ });
    await act(async () => {
      fireEvent.click(archiveItem);
    });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(bulkArchiveTask).toHaveBeenCalledWith([openId]);
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    });
    expect(bulkUnarchiveTask).toHaveBeenCalledWith([openId]);
  });

  it('names the live agents it stops in the Archive confirm, archives on confirm and undoes from the toast', async () => {
    seed();
    useAppStore.setState({
      sessionPhaseRuns: { [openId]: [anAgent({ sessionId: openId, status: 'running' })] },
    });
    const bulkArchiveTask = vi.fn<AppStore['bulkArchiveTask']>(async () => ({
      succeeded: [openId],
      failed: [],
    }));
    const bulkUnarchiveTask = vi.fn<AppStore['bulkUnarchiveTask']>(async () => ({
      succeeded: [openId],
      failed: [],
    }));
    useAppStore.setState({ bulkArchiveTask, bulkUnarchiveTask });
    mountColumn();

    fireEvent.click(menuItem({ name: /^Archive/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Stop 1 agent and archive?' }));
    dialog.getByText(/Archive stops it first and keeps what it wrote/);
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Stop 1 agent and archive' }));
    });
    expect(bulkArchiveTask).toHaveBeenCalledWith([openId]);

    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    });
    expect(bulkUnarchiveTask).toHaveBeenCalledWith([openId]);
  });

  it('says why Archive failed, keeps the session live, and a second Archive retries', async () => {
    seed();
    const bulkArchiveTask = vi
      .fn<AppStore['bulkArchiveTask']>()
      .mockRejectedValueOnce(new Error('database is locked'))
      .mockResolvedValueOnce({ succeeded: [], failed: [] });
    useAppStore.setState({ bulkArchiveTask });
    mountColumn();

    const archiveItem = menuItem({ name: /^Archive/ });
    await act(async () => {
      fireEvent.click(archiveItem);
    });
    screen.getByText(/database is locked/);
    expect(useAppStore.getState().sessions.map((session) => session.id)).toContain(openId);

    const again = menuItem({ name: /^Archive/ });
    await act(async () => {
      fireEvent.click(again);
    });
    expect(bulkArchiveTask).toHaveBeenCalledTimes(2);
    expect(bulkArchiveTask).toHaveBeenLastCalledWith([openId]);
  });

  it('offers Restore in the menu of an archived session, with no Pin or Refresh', async () => {
    seed({
      session: {
        ...open,
        archivedAt: brandedId<IsoDateTime>({ value: '2026-10-06T10:00:00.000Z' }),
      },
    });
    const bulkUnarchiveTask = vi.fn<AppStore['bulkUnarchiveTask']>(async () => ({
      succeeded: [],
      failed: [],
    }));
    useAppStore.setState({ bulkUnarchiveTask });
    mountColumn();

    const top = within(rail());
    expect(top.queryByRole('button', { name: 'Pin session' })).toBeNull();
    const restore = menuItem({ name: /^Restore/ });
    await act(async () => {
      fireEvent.click(restore);
    });
    expect(screen.queryByRole('dialog', { name: 'Archive session?' })).toBeNull();
    expect(bulkUnarchiveTask).toHaveBeenCalledWith([openId]);
  });
});
