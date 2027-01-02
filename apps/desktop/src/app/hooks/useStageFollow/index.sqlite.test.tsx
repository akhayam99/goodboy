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
  type StoryStore,
} from '../../../store/storyHarness';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { dockGridOwner } from '../../../store/slices/drawer/dockGridWrites';
import { openDestination } from '../../../shared/navigation/openDestination';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { useStageFollow } from '.';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });
const PAYMENTS = brandId<SessionId>({ value: 'session-payments-api' });
const NORTHWIND = brandId<SessionId>({ value: 'session-northwind-docs' });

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
    undoStack: [],
  });
  await useAppStore.getState().openBesideOnStage({
    workspaceId: HARBORLINE,
    anchorId: LEDGER,
    sessionId: NOTIFY,
    side: 'right',
    title: '',
  });
});

afterEach(() => {
  cleanup();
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

const openBrowserBeside = async (): Promise<void> => {
  useAppStore.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
  const placed = await useAppStore.getState().placeToolOnStage({
    workspaceId: HARBORLINE,
    key: 'browser',
    sessionId: null,
    anchorId: LEDGER,
    side: 'left',
    title: 'Browser',
  });
  expect(placed.isDone).toBe(true);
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
      await useAppStore.getState().showSessionOnStage({
        workspaceId: HARBORLINE,
        targetId: NOTIFY,
        sessionId: PAYMENTS,
      });
    });

    expect(idsOnStage()).toEqual([LEDGER, PAYMENTS]);
    expect(useAppStore.getState().currentSessionId).toBe(NOTIFY);
  });
});
