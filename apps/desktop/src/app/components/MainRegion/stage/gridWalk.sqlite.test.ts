import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { insertSession, insertWorkspace } from '@goodboy/db';
import {
  DOCK_FOCUS_PAGE,
  paneFitOf,
  paneInsertBeside,
  paneLeavesOf,
  paneRectsOf,
  paneRemove,
  paneToolsOf,
  type PaneSide,
} from '@goodboy/ui';
import { brandId, type Session, type SessionId, type WorkspaceId } from '@goodboy/types';
import { moveDockOrStage } from '../../../../features/session/toolPlaces/moveDockOrStage';
import { toolPlacesOf } from '../../../../features/session/toolPlaces/toolPlacesOf';
import { useStageFollow } from '../../../hooks/useStageFollow';
import { useStageMaximizeReset } from '../../../hooks/useStageMaximizeReset';
import { useSessionPinsSync } from '../../../../features/workspace/hooks/useSessionPinsSync';
import { closeStageView } from '../../../../shared/navigation/closeStageView';
import { closeSessionCell } from '../../../../shared/navigation/closeSessionCell';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { openViewBeside } from '../../../../shared/navigation/openViewBeside';
import { selectFocusedPlace } from '../../../../shared/navigation/selectFocusedPlace';
import { stageViewKeyOf } from '../../../../shared/navigation/stageViewKeyOf';
import { selectStageViewIds } from '../../../../shared/navigation/selectStageViewIds';
import { selectStageViewTree } from '../../../../shared/navigation/selectStageViewTree';
import { closeShellPanel } from '../../../../shared/shellFocus/closeShellPanel';
import { focusShellPanel } from '../../../../shared/shellFocus/focusShellPanel';
import { toggleMaximizeShellPanel } from '../../../../shared/shellFocus/toggleMaximizeShellPanel';
import { dockGridOwner } from '../../../../store/slices/drawer/dockGridWrites';
import { placedGridOf } from '../../../../store/slices/drawer/dockStage/placedGridOf';
import { panelFocusKeyOf } from '../../../../store/slices/drawer/panelFocusKeyOf';
import { shellPanelsOf } from '../../../../store/slices/drawer/shellPanelsOf';
import {
  STAGE_PLACE_IDS,
  type StagePlaceId,
} from '../../../../store/slices/shellStage/stagePlaceIds';
import { stageBaseTreeOf } from '../../../../store/slices/shellStage/stageBaseTreeOf';
import { stagePlaceIdOf } from '../../../../store/slices/shellStage/stagePlaceIdOf';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const IDS = ['ledger-core', 'notify-relay', 'payments-api', 'acme-billing', 'cascadia-web'].map(
  (value) => brandId<SessionId>({ value }),
);
const TOOLS = ['browser', 'browser', 'monitoring'] as const;
const ROOM = { width: 1900, height: 1100 };
const STEPS = 120;
const QUIET_CHANGES = 3;
const SETTLE_TURNS = 400;

type Seeded = {
  readonly next: (below: number) => number;
};

const seededOf = (seed: number): Seeded => {
  let value = seed;
  return {
    next: (below) => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return Math.floor((value / 2147483648) * below);
    },
  };
};

let useAppStore: StoryStore;
let everySession: ReadonlyArray<Session> = [];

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
  const sessions = IDS.map((id) =>
    buildStorySession({ id, workspaceId: HARBORLINE, goal: String(id) }),
  );
  for (const session of sessions) {
    await insertSession(db, session);
  }
  everySession = sessions;
  useAppStore.setState({
    sessions,
    shellStage: {},
    shellStageNotice: {},
    shellStageMaximized: {},
    undoStack: [],
    currentWorkspaceId: HARBORLINE,
    currentSessionId: IDS[0] ?? null,
  });
  dockGridOwner.take({ workspaceId: HARBORLINE });
});

const state = () => useAppStore.getState();

const openTools = (): ReadonlyArray<string> =>
  state()
    .drawerGrid.columns.flat()
    .map((panel) => panel.kind);

const pagesShown = (): ReadonlyArray<StagePlaceId> =>
  selectStageViewIds({ state: state() }).flatMap((id) => stagePlaceIdOf({ id }) ?? []);

type Step = {
  readonly name: string;
  readonly run: (seeded: Seeded) => unknown;
};

type BesideParams = {
  readonly anchorId: string;
  readonly sessionId: SessionId;
  readonly side: PaneSide;
};

const hasRoomBeside = ({ anchorId, sessionId, side }: BesideParams): boolean => {
  const tree = stageBaseTreeOf({
    tree: selectStageViewTree({ state: state() }),
    anchorId,
    apartId: state().shellStageApart,
  });
  const isHere = ({ id }: { readonly id: string }): boolean =>
    paneLeavesOf({ tree }).some((cell) => cell.id === id);
  if (anchorId === sessionId || !isHere({ id: anchorId })) {
    return false;
  }
  const without = isHere({ id: sessionId }) ? paneRemove({ tree, id: sessionId }) : tree;
  return (
    without !== null &&
    paneFitOf({
      tree: paneInsertBeside({ tree: without, anchorId, id: sessionId, side }),
      ...ROOM,
    }) === 'fits'
  );
};

const pickOf = <Item>(items: ReadonlyArray<Item>, seeded: Seeded): Item | undefined =>
  items[seeded.next(items.length)];

const WALK_STEPS: ReadonlyArray<Step> = [
  {
    name: 'open a tool',
    run: (seeded) => {
      const kind = pickOf(TOOLS, seeded);
      if (kind === 'browser') {
        state().openDrawer({ kind, sessionId: null, payload: null });
      }
      if (kind === 'monitoring') {
        state().openDrawer({ kind, sessionId: null, payload: null });
      }
    },
  },
  {
    name: 'move a tool',
    run: async (seeded) => {
      const key = pickOf(openTools(), seeded);
      if (key === undefined) {
        return;
      }
      const places = toolPlacesOf({
        state: state(),
        tree: selectStageViewTree({ state: state() }),
        key,
        room: ROOM,
      }).filter((place) => !place.isCurrent);
      const place = pickOf(places, seeded);
      if (place === undefined) {
        return;
      }
      const { target } = place;
      const isDone = await moveDockOrStage({
        key,
        unit: 'panel',
        target: target.at === 'stage' ? { ...target, room: ROOM } : target,
      });
      if (target.at === 'stage') {
        expect(isDone, `${key} was offered ${place.side}`).toBe(true);
      }
    },
  },
  {
    name: 'close a tool',
    run: (seeded) => {
      const key = pickOf(openTools(), seeded);
      if (key !== undefined) {
        closeShellPanel({ key });
      }
    },
  },
  {
    name: 'open a session beside',
    run: async (seeded) => {
      const anchorId = stageViewKeyOf({ state: state() });
      const session = pickOf(state().sessions, seeded);
      const side = pickOf(['left', 'right', 'top', 'bottom'] as const, seeded);
      if (session === undefined || side === undefined || anchorId === null) {
        return;
      }
      const canOpen = hasRoomBeside({ anchorId, sessionId: session.id, side });
      const outcome = await state().openBesideOnStage({
        workspaceId: HARBORLINE,
        anchorId,
        viewId: session.id,
        side,
        title: '',
        room: ROOM,
      });
      expect(outcome.isDone, `a session opens ${side} when there is room for it`).toBe(canOpen);
    },
  },
  {
    name: 'open a page beside',
    run: (seeded) => {
      const viewId = pickOf(STAGE_PLACE_IDS, seeded);
      return viewId === undefined ? undefined : openViewBeside({ viewId });
    },
  },
  {
    name: 'focus a page',
    run: (seeded) => {
      const placeId = pickOf(pagesShown(), seeded);
      if (placeId !== undefined) {
        state().focusStagePlace({ placeId });
      }
    },
  },
  {
    name: 'close a page',
    run: (seeded) => {
      const viewId = pickOf(pagesShown(), seeded);
      return viewId === undefined || selectStageViewIds({ state: state() }).length < 2
        ? undefined
        : closeStageView({ viewId });
    },
  },
  { name: 'open Mail', run: () => openDestination({ id: 'mail' }) },
  {
    name: 'open a session',
    run: (seeded) => {
      const session = pickOf(state().sessions, seeded);
      if (session !== undefined) {
        state().navigate({ to: sessionPlace({ sessionId: session.id }) });
      }
    },
  },
  {
    name: 'close a session',
    run: (seeded) => {
      const shown = selectStageViewIds({ state: state() });
      const open = state().sessions.filter(({ id }) => shown.some((one) => one === id));
      const sessionId = pickOf(open, seeded)?.id ?? state().currentSessionId;
      if (sessionId !== null) {
        closeSessionCell({ sessionId });
      }
    },
  },
  {
    name: 'bring a session back',
    run: (seeded) => {
      const session = pickOf(
        everySession.filter(({ id }) => !state().sessions.some((known) => known.id === id)),
        seeded,
      );
      if (session !== undefined) {
        useAppStore.setState((current) => ({ sessions: [...current.sessions, session] }));
      }
    },
  },
  {
    name: 'archive a session',
    run: (seeded) => {
      const gone = pickOf(state().sessions, seeded);
      if (gone === undefined || state().sessions.length < 2) {
        return;
      }
      useAppStore.setState((current) => ({
        sessions: current.sessions.filter((session) => session.id !== gone.id),
        currentSessionId: current.currentSessionId === gone.id ? null : current.currentSessionId,
        undoStack: [],
      }));
    },
  },
  { name: 'maximize', run: () => toggleMaximizeShellPanel({}) },
  { name: 'restore', run: () => toggleMaximizeShellPanel({}) },
  { name: 'undo', run: () => state().undoLastOperation() },
  { name: 'open the Board', run: () => openDestination({ id: 'board' }) },
  {
    name: 'click in a tool',
    run: (seeded) => {
      const key = pickOf(openTools(), seeded);
      if (key !== undefined) {
        focusShellPanel({ key });
      }
    },
  },
  { name: 'click in the session', run: () => focusShellPanel({ key: DOCK_FOCUS_PAGE }) },
];

const oftenOf = (names: ReadonlyArray<string>): ReadonlyArray<Step> =>
  WALK_STEPS.filter((step) => names.includes(step.name));

const WALK: ReadonlyArray<Step> = [
  ...WALK_STEPS,
  ...oftenOf(['open a tool', 'move a tool', 'open a session beside', 'bring a session back']),
  ...oftenOf(['move a tool', 'open a session beside', 'bring a session back', 'open a session']),
  ...oftenOf(['open a tool', 'move a tool', 'open a session beside', 'open a session']),
];

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < SETTLE_TURNS; turn += 1) {
    await Promise.resolve();
  }
};

const checkPage = (trail: string): void => {
  const now = state();
  const known = now.sessions.map((session) => session.id);
  const tree = selectStageViewTree({ state: now });
  const shown = selectStageViewIds({ state: now });
  if (now.currentSessionId !== null) {
    expect(known, `${trail}: the open page is a session`).toContain(now.currentSessionId);
  }
  expect(
    shown.filter((id) => stagePlaceIdOf({ id }) === null && !known.some((one) => one === id)),
    `${trail}: no gone session`,
  ).toEqual([]);

  const onPage = shown.length === 0 ? [] : paneToolsOf({ tree }).map((tool) => tool.key);
  const placed = placedGridOf({ state: now });
  const under = placed.bottom?.keys ?? [];
  const besideKeys = placed.stage?.keys ?? [];
  expect([...onPage].sort(), `${trail}: the page draws the tools it holds`).toEqual(
    [...besideKeys].sort(),
  );
  openTools().forEach((key) => {
    const homes = [onPage, under].filter((keys) => keys.includes(key)).length;
    expect(homes, `${trail}: ${key} has one home`).toBeLessThanOrEqual(1);
  });

  const maximizedId = now.shellStageMaximized[HARBORLINE] ?? null;
  if (maximizedId !== null && shown.length > 1) {
    expect(maximizedId, `${trail}: the view with the focus is the one maximized`).toBe(
      selectFocusedPlace({ state: now }) ?? now.currentSessionId,
    );
  }

  const focus = panelFocusKeyOf({ panels: shellPanelsOf({ state: now }) });
  expect([DOCK_FOCUS_PAGE, ...openTools()], `${trail}: the outline is on something open`).toContain(
    focus,
  );

  if (tree !== null && shown.length > 0) {
    expect(
      paneLeavesOf({ tree }).map((leaf) => leaf.id),
      `${trail}: the view in use is drawn`,
    ).toContain(stageViewKeyOf({ state: now }));
    const gaps = 1.05;
    const area = paneRectsOf({ tree, ...ROOM }).reduce(
      (sum, rect) => sum + rect.width * rect.height,
      0,
    );
    expect(area * gaps, `${trail}: the cells fill the page`).toBeGreaterThan(
      ROOM.width * ROOM.height,
    );
  }
};

const readsAtRest = async (): Promise<number> => {
  const reads = vi.spyOn(storySqlite(), 'select');
  for (let change = 0; change < QUIET_CHANGES; change += 1) {
    useAppStore.setState({ sessions: [...state().sessions] });
  }
  await settle();
  const count = reads.mock.calls.length;
  reads.mockRestore();
  return count;
};

const isCrowded = (): boolean => {
  const tree = selectStageViewTree({ state: state() });
  return selectStageViewIds({ state: state() }).length > 1 && paneToolsOf({ tree }).length > 0;
};

describe('a walk of random steps over the grid', () => {
  it.each([1, 7, 19, 42, 77, 104, 251, 999])('holds together, seed %i', async (seed) => {
    const seeded = seededOf(seed);
    const { unmount } = renderHook(() => {
      useSessionPinsSync();
      useStageMaximizeReset();
      useStageFollow();
    });
    state().openDrawer({ kind: 'browser', sessionId: null, payload: null });
    await settle();
    const trail: Array<string> = [];
    let crowded = 0;

    for (let count = 0; count < STEPS; count += 1) {
      const step = pickOf(WALK, seeded);
      if (step === undefined) {
        throw new Error('the walk has steps');
      }
      trail.push(step.name);
      const at = `seed ${seed}, step ${count}, after ${trail.slice(-4).join(' > ')}`;
      await step.run(seeded);
      await settle();
      await vi.waitFor(() => checkPage(at));
      expect(await readsAtRest(), `${at}: no read at rest`).toBe(0);
      crowded += isCrowded() ? 1 : 0;
    }

    expect(crowded, 'the walk went through sessions beside a tool').toBeGreaterThan(0);
    unmount();
  });
});
