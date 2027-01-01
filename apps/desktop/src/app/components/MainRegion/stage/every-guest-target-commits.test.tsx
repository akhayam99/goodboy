// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { insertSession, insertWorkspace, setWorkspaceValue } from '@goodboy/db';
import { paneLeavesOf, paneRectsOf, paneToolsOf, type PaneNode } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { dockGridOwner } from '../../../../store/slices/drawer/dockGridWrites';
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
const LEDGER = 'session-ledger-core';
const NOTIFY = 'session-notify-relay';
const PAYMENTS = 'session-payments-api';
const GOALS: Readonly<Record<string, string>> = {
  [LEDGER]: 'Ledger core',
  [NOTIFY]: 'Notify relay',
  [PAYMENTS]: 'Payments API',
};
const TOLERANCE_PX = 1;

type Size = { readonly width: number; readonly height: number };

type Layout = {
  readonly name: string;
  readonly tree: PaneNode;
  readonly size: Size;
  readonly labels: ReadonlyArray<string> | null;
};

type SplitParams = {
  readonly axis: 'row' | 'column';
  readonly children: ReadonlyArray<PaneNode>;
};

const leaf = (id: string): PaneNode => ({ kind: 'leaf', id });

const split = ({ axis, children }: SplitParams): PaneNode => ({
  kind: 'split',
  axis,
  weights: children.map(() => 1 / children.length),
  children,
});

const WIDE: Size = { width: 1216, height: 800 };

const LAYOUTS: ReadonlyArray<Layout> = [
  {
    name: 'two side by side',
    tree: split({ axis: 'row', children: [leaf(LEDGER), leaf(NOTIFY)] }),
    size: WIDE,
    labels: [
      'Over Ledger core',
      'Over Notify relay',
      'Over the whole page',
      'Between Ledger core and Notify relay',
      'Left of the whole page',
      'Under Ledger core',
      'Under Notify relay',
    ],
  },
  {
    name: 'two stacked',
    tree: split({ axis: 'column', children: [leaf(LEDGER), leaf(NOTIFY)] }),
    size: WIDE,
    labels: ['Left of the whole page'],
  },
  {
    name: 'a session left and two stacked on the right',
    tree: split({
      axis: 'row',
      children: [leaf(LEDGER), split({ axis: 'column', children: [leaf(NOTIFY), leaf(PAYMENTS)] })],
    }),
    size: WIDE,
    labels: null,
  },
  {
    name: 'two side by side in a tall window',
    tree: split({ axis: 'row', children: [leaf(LEDGER), leaf(NOTIFY)] }),
    size: { width: 820, height: 800 },
    labels: [
      'Over Ledger core',
      'Over Notify relay',
      'Over the whole page',
      'Under Ledger core',
      'Under Notify relay',
    ],
  },
  {
    name: 'narrow window',
    tree: split({ axis: 'row', children: [leaf(LEDGER), leaf(NOTIFY)] }),
    size: { width: 780, height: 800 },
    labels: [],
  },
];

let useAppStore: StoryStore;
let STAGE_GUEST_SOURCE: typeof import('./stageGuestSource').STAGE_GUEST_SOURCE;
let moveDockOrStage: typeof import('../../../../features/session/toolPlaces/moveDockOrStage').moveDockOrStage;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ STAGE_GUEST_SOURCE } = await import('./stageGuestSource'));
  ({ moveDockOrStage } = await import('../../../../features/session/toolPlaces/moveDockOrStage'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const sessions = [LEDGER, NOTIFY, PAYMENTS].map((id) =>
    buildStorySession({
      id: brandId<SessionId>({ value: id }),
      workspaceId: HARBORLINE,
      goal: GOALS[id] ?? id,
    }),
  );
  for (const session of sessions) {
    await insertSession(db, session);
  }
  useAppStore.setState({
    sessions,
    currentWorkspaceId: HARBORLINE,
    currentSessionId: brandId<SessionId>({ value: LEDGER }),
    shellStage: {},
    shellStageNotice: {},
    undoStack: [],
  });
  dockGridOwner.take({ workspaceId: HARBORLINE });
  useAppStore.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type HarnessProps = {
  readonly tree: PaneNode;
};

const Harness = ({ tree }: HarnessProps) => (
  <div data-stage-surfaces="">
    {paneLeavesOf({ tree }).map((entry) => (
      <div key={entry.id} data-pane-cell={entry.id} />
    ))}
    {paneToolsOf({ tree }).map((tool) => (
      <div key={tool.key} data-pane-guest={tool.key} />
    ))}
  </div>
);

type MockParams = {
  readonly tree: PaneNode;
  readonly size: Size;
};

const mockBoxes = ({ tree, size }: MockParams): void => {
  const rects = paneRectsOf({ tree, ...size });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const id = this.getAttribute('data-pane-cell') ?? this.getAttribute('data-pane-guest');
    const found = rects.find((entry) => entry.id === id);
    return found === undefined
      ? new DOMRect(0, 0, size.width, size.height)
      : new DOMRect(found.x, found.y, found.width, found.height);
  });
};

const seed = async ({ tree }: { readonly tree: PaneNode }): Promise<void> => {
  useAppStore.setState({ shellStage: { [HARBORLINE]: tree } });
  await setWorkspaceValue({
    db: storySqlite(),
    workspaceId: HARBORLINE,
    key: 'shell.stage',
    value: JSON.stringify({ v: 1, tree }),
  });
};

describe('every target a Browser drag draws on the stage commits the layout its landing showed', () => {
  it.each(LAYOUTS)('$name', async ({ tree, size, labels }) => {
    await seed({ tree });
    mockBoxes({ tree, size });
    render(<Harness tree={tree} />);
    const gridBefore = useAppStore.getState().drawerGrid;
    const spots = STAGE_GUEST_SOURCE.spotsOf({ key: 'browser' });
    if (labels !== null) {
      expect(spots.map((spot) => spot.label).sort()).toEqual([...labels].sort());
    }
    for (const spot of spots) {
      await seed({ tree });
      useAppStore.setState({ drawerGrid: gridBefore });
      const isDone = await moveDockOrStage({
        key: 'browser',
        unit: 'panel',
        target: { at: 'stage', anchorId: spot.anchorId, side: spot.side },
      });
      expect(isDone, spot.label).toBe(true);
      const after = useAppStore.getState().shellStage[HARBORLINE] ?? null;
      const placed = paneRectsOf({ tree: after, ...size }).find((entry) => entry.id === 'browser');
      expect(placed, spot.label).toBeDefined();
      expect(Math.abs((placed?.x ?? NaN) - spot.landing.x), spot.label).toBeLessThanOrEqual(
        TOLERANCE_PX,
      );
      expect(Math.abs((placed?.y ?? NaN) - spot.landing.y), spot.label).toBeLessThanOrEqual(
        TOLERANCE_PX,
      );
      expect(Math.abs((placed?.width ?? NaN) - spot.landing.width), spot.label).toBeLessThanOrEqual(
        TOLERANCE_PX,
      );
      expect(
        Math.abs((placed?.height ?? NaN) - spot.landing.height),
        spot.label,
      ).toBeLessThanOrEqual(TOLERANCE_PX);
    }
  });

  it('keeps its word when the page is drawn smaller at the drop than when the drag began', async () => {
    const tree = split({ axis: 'row', children: [leaf(LEDGER), leaf(NOTIFY)] });
    await seed({ tree });
    mockBoxes({ tree, size: WIDE });
    render(<Harness tree={tree} />);
    const spot = STAGE_GUEST_SOURCE.spotsOf({ key: 'browser' }).find(
      (candidate) => candidate.label === 'Under Ledger core',
    );
    if (spot === undefined) {
      throw new Error('the drag offers the foot of Ledger core');
    }
    vi.restoreAllMocks();
    mockBoxes({ tree, size: { width: WIDE.width, height: 480 } });

    expect(
      await moveDockOrStage({
        key: 'browser',
        unit: 'panel',
        target: {
          at: 'stage',
          anchorId: spot.anchorId,
          side: spot.side,
          ...(spot.room !== undefined && { room: spot.room }),
        },
      }),
    ).toBe(true);
  });

  it('offers no stage target for a tool that cannot sit among the sessions', async () => {
    const [layout] = LAYOUTS;
    if (layout === undefined) {
      throw new Error('layout missing');
    }
    await seed({ tree: layout.tree });
    mockBoxes({ tree: layout.tree, size: layout.size });
    render(<Harness tree={layout.tree} />);

    expect(STAGE_GUEST_SOURCE.spotsOf({ key: 'monitoring' })).toEqual([]);
  });

  it('offers the left and the top of a page with one session, and keeps them on commit', async () => {
    const tree = leaf(LEDGER);
    mockBoxes({ tree, size: WIDE });
    render(
      <div data-stage-surfaces="">
        <div data-pane-solo={LEDGER} />
      </div>,
    );
    const gridBefore = useAppStore.getState().drawerGrid;
    const spots = STAGE_GUEST_SOURCE.spotsOf({ key: 'browser' });

    expect(spots.map((spot) => spot.label)).toEqual(['Left of Ledger core', 'Over Ledger core']);
    for (const spot of spots) {
      useAppStore.setState({ drawerGrid: gridBefore, shellStage: {} });
      await setWorkspaceValue({
        db: storySqlite(),
        workspaceId: HARBORLINE,
        key: 'shell.stage',
        value: JSON.stringify({ v: 1, tree: null }),
      });
      const isDone = await moveDockOrStage({
        key: 'browser',
        unit: 'panel',
        target: { at: 'stage', anchorId: spot.anchorId, side: spot.side },
      });
      const after = useAppStore.getState().shellStage[HARBORLINE] ?? null;
      const placed = paneRectsOf({ tree: after, ...WIDE }).find((entry) => entry.id === 'browser');

      expect(isDone).toBe(true);
      expect(placed).toMatchObject(spot.landing);
    }
  });
});
