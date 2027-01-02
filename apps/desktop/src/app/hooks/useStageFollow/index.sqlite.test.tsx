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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneLeavesOf, paneToolsOf } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  type StoryStore,
} from '../../../store/storyHarness';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { placedGridOf } from '../../../store/slices/drawer/dockStage/placedGridOf';
import { changeShellStage } from '../../../store/slices/shellStage/changeShellStage';
import { stageChanges } from '../../../store/slices/shellStage/stageChanges';
import type { DrawerRequest } from '../../../store/slices/drawer/state';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { dockGridOwner } from '../../../store/slices/drawer/dockGridWrites';
import type { StageViewId } from '../../../store/slices/shellStage/stagePlaceIds';
import { focusStageView } from '../../../shared/navigation/focusStageView';
import { openDestination } from '../../../shared/navigation/openDestination';
import { openViewBeside } from '../../../shared/navigation/openViewBeside';
import { selectIsBoardShown } from '../../../shared/navigation/selectIsBoardShown';
import { selectStageViewIds } from '../../../shared/navigation/selectStageViewIds';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { useStageFollow } from '.';
import { SHELL_STAGE_KEY } from '../../../store/slices/shellStage/shellStageKey';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });
const PAYMENTS = brandId<SessionId>({ value: 'session-payments-api' });
const NORTHWIND = brandId<SessionId>({ value: 'session-northwind-docs' });

const TERMINAL: DrawerRequest = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: brandId<TerminalTabId>({ value: 'term-harborline' }) },
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const sessions = [LEDGER, NOTIFY, PAYMENTS, NORTHWIND].map((id) =>
    buildStorySession({ id, workspaceId: HARBORLINE, goal: id }),
  );
  for (const session of sessions) {
    await insertSession(db, session);
  }
  useAppStore.setState({
    sessions,
    currentWorkspaceId: HARBORLINE,
    currentSessionId: NOTIFY,
    shellStage: {},
    shellStageNotice: {},
    shellStageFocus: null,
    shellStageStudios: {},
    openBoardWorkspaceId: null,
    appStudio: null,
    undoStack: [],
  });
  await useAppStore.getState().openBesideOnStage({
    workspaceId: HARBORLINE,
    anchorId: LEDGER,
    viewId: NOTIFY,
    side: 'right',
    title: '',
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const idsOnStage = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: useAppStore.getState().shellStage[HARBORLINE] ?? null }).map(
    (leaf) => leaf.id,
  );

type GoParams = {
  readonly sessionId: SessionId;
};

const go = ({ sessionId }: GoParams): void => {
  act(() => useAppStore.getState().navigate({ to: sessionPlace({ sessionId }) }));
};

const toolsOnPage = (): ReadonlyArray<string> =>
  paneToolsOf({ tree: selectStageViewTree({ state: useAppStore.getState() }) }).map(
    (tool) => tool.key,
  );

const toolsUnderPage = (): ReadonlyArray<string> =>
  placedGridOf({ state: useAppStore.getState() }).bottom?.keys ?? [];

const openTools = (): ReadonlyArray<string> =>
  useAppStore
    .getState()
    .drawerGrid.columns.flat()
    .map(({ kind }) => kind);

const takeOutElsewhere = async (): Promise<void> => {
  await act(async () => {
    await changeShellStage({
      workspaceId: HARBORLINE,
      change: stageChanges.showHere({
        targetId: NOTIFY,
        viewId: PAYMENTS,
        refusal: { sentence: null },
      }),
    });
    await useAppStore.getState().loadShellStage({ workspaceId: HARBORLINE });
  });
};

type BrowserParams = {
  readonly soloId?: SessionId;
  readonly anchorId?: SessionId;
};

const openBrowserBeside = async ({
  soloId = LEDGER,
  anchorId = LEDGER,
}: BrowserParams = {}): Promise<void> => {
  useAppStore.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
  const placed = await useAppStore.getState().placeToolOnStage({
    workspaceId: HARBORLINE,
    key: 'browser',
    soloId,
    anchorId,
    side: 'left',
    title: 'Browser',
  });
  expect(placed.isDone).toBe(true);
};

type ViewParams = {
  readonly viewId: StageViewId;
};

const shownIds = (): ReadonlyArray<string> => selectStageViewIds({ state: useAppStore.getState() });

const openBeside = async ({ viewId }: ViewParams): Promise<void> => {
  await act(async () => {
    expect((await openViewBeside({ viewId })).isDone).toBe(true);
  });
};

const showAlone = async ({ viewId }: ViewParams): Promise<void> => {
  await act(async () => {
    await useAppStore.getState().clearShellStage({ workspaceId: HARBORLINE });
  });
  act(() => focusStageView({ id: viewId }));
};

const undoOnce = async (): Promise<void> => {
  await act(async () => {
    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
  });
};

describe('useStageFollow', () => {
  it('replaces only the focused cell when two navigations land in one tick', async () => {
    renderHook(() => useStageFollow());
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);

    go({ sessionId: PAYMENTS });
    go({ sessionId: NORTHWIND });

    await waitFor(() => expect(idsOnStage()).toEqual([LEDGER, NORTHWIND]));
    expect(useAppStore.getState().shellStageNotice[HARBORLINE] ?? null).toBeNull();
  });

  it('brings the replaced session back with Undo', async () => {
    renderHook(() => useStageFollow());

    go({ sessionId: PAYMENTS });
    await waitFor(() => expect(idsOnStage()).toEqual([LEDGER, PAYMENTS]));

    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
  });

  it('goes back to the session that Undo puts back, with the tool beside it', async () => {
    dockGridOwner.take({ workspaceId: HARBORLINE });
    renderHook(() => useStageFollow());
    await openBrowserBeside();
    go({ sessionId: PAYMENTS });
    await waitFor(() => expect(idsOnStage()).toEqual([LEDGER, PAYMENTS]));

    await act(async () => {
      await useAppStore.getState().undoLastOperation({});
    });

    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
    expect(useAppStore.getState().currentSessionId).toBe(NOTIFY);
    expect(toolsOnPage()).toEqual(['browser']);
  });

  it('goes back to the page that had another session opened beside it', async () => {
    renderHook(() => useStageFollow());
    await showAlone({ viewId: '@mail' });
    await openBeside({ viewId: '@team' });
    await openBeside({ viewId: PAYMENTS });
    expect(useAppStore.getState().currentSessionId).toBe(PAYMENTS);

    await undoOnce();

    expect(idsOnStage()).toEqual(['@mail', '@team']);
    expect(shownIds()).toEqual(['@mail', '@team']);
  });

  it('goes back to the one session, with the Browser on its left', async () => {
    dockGridOwner.take({ workspaceId: HARBORLINE });
    renderHook(() => useStageFollow());
    await showAlone({ viewId: LEDGER });
    await openBrowserBeside();
    await openBeside({ viewId: PAYMENTS });

    await undoOnce();

    expect(useAppStore.getState().currentSessionId).toBe(LEDGER);
    expect(idsOnStage()).toEqual([LEDGER]);
    expect(toolsOnPage()).toEqual(['browser']);
  });

  it('goes back to the session that was alone', async () => {
    renderHook(() => useStageFollow());
    await showAlone({ viewId: LEDGER });
    await openBeside({ viewId: PAYMENTS });

    await undoOnce();

    expect(useAppStore.getState().currentSessionId).toBe(LEDGER);
    expect(idsOnStage()).toEqual([]);
  });

  it('goes back to the page that was alone, and leaves the grid that waited as it was', async () => {
    renderHook(() => useStageFollow());
    act(() => openDestination({ id: 'board' }));
    await openBeside({ viewId: PAYMENTS });
    expect(idsOnStage()).toEqual(['@board', PAYMENTS]);

    await undoOnce();

    expect(useAppStore.getState().currentSessionId).toBeNull();
    expect(selectIsBoardShown({ state: useAppStore.getState() })).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
  });

  it('draws the running tool after a reset, a session beside, and two Undo', async () => {
    dockGridOwner.take({ workspaceId: HARBORLINE });
    renderHook(() => useStageFollow());
    await openBrowserBeside();
    await act(async () => {
      await useAppStore.getState().resetDockGrid({ workspaceId: HARBORLINE });
    });
    expect(toolsOnPage()).toEqual([]);
    await openBeside({ viewId: PAYMENTS });

    await undoOnce();
    await undoOnce();

    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
    expect(useAppStore.getState().currentSessionId).toBe(NOTIFY);
    expect(shownIds()).toEqual([LEDGER, NOTIFY]);
    expect(toolsOnPage()).toEqual(['browser']);
  });

  it('puts a session back in its place when Undo ran under Mail', async () => {
    dockGridOwner.take({ workspaceId: HARBORLINE });
    renderHook(() => useStageFollow());
    await openBrowserBeside();
    go({ sessionId: PAYMENTS });
    await waitFor(() => expect(idsOnStage()).toEqual([LEDGER, PAYMENTS]));
    act(() => openDestination({ id: 'mail' }));

    await act(async () => {
      await useAppStore.getState().undoLastOperation({});
    });
    expect(useAppStore.getState().appStudio?.kind).toBe('mail');

    go({ sessionId: PAYMENTS });
    await waitFor(() => expect(idsOnStage()).toContain(PAYMENTS));
    expect(toolsOnPage()).toEqual(['browser']);
  });

  it('keeps the open session when another window takes it out of the grid', async () => {
    renderHook(() => useStageFollow());

    await act(async () => {
      await useAppStore.getState().showViewOnStage({
        workspaceId: HARBORLINE,
        targetId: NOTIFY,
        viewId: PAYMENTS,
      });
    });

    expect(idsOnStage()).toEqual([LEDGER, PAYMENTS]);
    expect(useAppStore.getState().currentSessionId).toBe(NOTIFY);
  });

  it('keeps the tool on the page when another window takes the open session out', async () => {
    dockGridOwner.take({ workspaceId: HARBORLINE });
    renderHook(() => useStageFollow());
    await openBrowserBeside();

    await takeOutElsewhere();

    expect(useAppStore.getState().currentSessionId).toBe(NOTIFY);
    expect(toolsOnPage()).toEqual([]);
    expect(toolsUnderPage()).toEqual(['browser']);

    go({ sessionId: LEDGER });
    expect(toolsOnPage()).toEqual(['browser']);
    expect(toolsUnderPage()).toEqual([]);
  });

  it('keeps a tool moved to the left of a session that stands apart', async () => {
    dockGridOwner.take({ workspaceId: HARBORLINE });
    renderHook(() => useStageFollow());
    await takeOutElsewhere();
    await openBrowserBeside({ soloId: NOTIFY, anchorId: NOTIFY });

    expect(toolsOnPage()).toEqual(['browser']);
    expect(shownIds()).toEqual([NOTIFY]);
  });

  it('gives the Browser of the grid that waited back to the dock for a Terminal', async () => {
    dockGridOwner.take({ workspaceId: HARBORLINE });
    renderHook(() => useStageFollow());
    await openBrowserBeside();
    act(() => useAppStore.getState().openDrawer(TERMINAL));
    act(() => openDestination({ id: 'board' }));
    expect(toolsUnderPage()).toEqual(['browser']);

    await act(async () => {
      const moved = await useAppStore.getState().placeToolOnStage({
        workspaceId: HARBORLINE,
        key: 'terminal',
        soloId: '@board',
        anchorId: '@board',
        side: 'left',
        title: 'Terminal',
      });
      expect(moved.isDone).toBe(true);
    });

    expect(toolsOnPage()).toEqual(['terminal']);
    expect(useAppStore.getState().drawerGrid.stage?.keys).toEqual(['terminal']);
    expect(openTools()).toEqual(['terminal', 'browser']);

    await undoOnce();
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
    expect(toolsUnderPage()).toEqual(['browser']);
  });

  it('keeps the tool on the page when the open session cannot go in the grid', async () => {
    dockGridOwner.take({ workspaceId: HARBORLINE });
    renderHook(() => useStageFollow());
    await openBrowserBeside();
    const db = storySqlite();
    const execute = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
      if (params?.includes(SHELL_STAGE_KEY) === true) {
        throw new Error('the disk is full');
      }
      return execute(sql, params);
    });

    go({ sessionId: PAYMENTS });

    await waitFor(() => expect(toolsUnderPage()).toEqual(['browser']));
    expect(toolsOnPage()).toEqual([]);
  });
});
