// @vitest-environment happy-dom
import { useRef } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { insertSession, insertWorkspace, setWorkspaceValue } from '@goodboy/db';
import {
  paneDropRegistry,
  paneLeavesOf,
  paneMarksOf,
  paneRectsOf,
  paneZoneAt,
  type PaneLeafRect,
  type PaneNode,
} from '@goodboy/ui';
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
const CASCADIA = 'session-cascadia-web';
const NORTHWIND = 'session-northwind-etl';
const OUTSIDE = 'session-acme-billing';
const ALL_IDS = [LEDGER, NOTIFY, PAYMENTS, CASCADIA, NORTHWIND, OUTSIDE];
const TOLERANCE_PX = 1;

type Size = { readonly width: number; readonly height: number };

type Layout = {
  readonly name: string;
  readonly tree: PaneNode | null;
  readonly size: Size;
  readonly bars: number | null;
};

type LeafParams = { readonly id: string };

type SplitParams = {
  readonly axis: 'row' | 'column';
  readonly children: ReadonlyArray<PaneNode>;
};

const leaf = ({ id }: LeafParams): PaneNode => ({ kind: 'leaf', id });

const split = ({ axis, children }: SplitParams): PaneNode => ({
  kind: 'split',
  axis,
  weights: children.map(() => 1 / children.length),
  children,
});

const WIDE: Size = { width: 1216, height: 800 };

const LAYOUTS: ReadonlyArray<Layout> = [
  { name: 'one session', tree: null, size: WIDE, bars: 4 },
  {
    name: 'two side by side',
    tree: split({ axis: 'row', children: [leaf({ id: LEDGER }), leaf({ id: NOTIFY })] }),
    size: WIDE,
    bars: 7,
  },
  {
    name: 'two stacked',
    tree: split({ axis: 'column', children: [leaf({ id: LEDGER }), leaf({ id: NOTIFY })] }),
    size: WIDE,
    bars: 4,
  },
  {
    name: 'three in a row',
    tree: split({
      axis: 'row',
      children: [leaf({ id: LEDGER }), leaf({ id: NOTIFY }), leaf({ id: PAYMENTS })],
    }),
    size: { width: 1240, height: 800 },
    bars: null,
  },
  {
    name: 'four sessions',
    tree: split({
      axis: 'column',
      children: [
        split({ axis: 'row', children: [leaf({ id: LEDGER }), leaf({ id: NOTIFY })] }),
        split({ axis: 'row', children: [leaf({ id: PAYMENTS }), leaf({ id: CASCADIA })] }),
      ],
    }),
    size: WIDE,
    bars: 0,
  },
  {
    name: 'narrow window',
    tree: split({ axis: 'row', children: [leaf({ id: LEDGER }), leaf({ id: NOTIFY })] }),
    size: { width: 780, height: 800 },
    bars: 0,
  },
];

let useAppStore: StoryStore;
let dropOnStage: typeof import('./dropOnStage').dropOnStage;
let useStageDropTarget: typeof import('../../../hooks/useStageDropTarget').useStageDropTarget;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ dropOnStage } = await import('./dropOnStage'));
  ({ useStageDropTarget } = await import('../../../hooks/useStageDropTarget'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const sessions = ALL_IDS.map((id) =>
    buildStorySession({ id: brandId<SessionId>({ value: id }), workspaceId: HARBORLINE, goal: id }),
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
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type HarnessProps = {
  readonly tree: PaneNode | null;
};

const Harness = ({ tree }: HarnessProps) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useStageDropTarget({ rootRef });
  return (
    <div ref={rootRef} data-main-stage="">
      <div data-stage-surfaces="">
        {tree === null
          ? null
          : paneLeavesOf({ tree }).map((entry) => <div key={entry.id} data-pane-cell={entry.id} />)}
      </div>
    </div>
  );
};

type MockParams = {
  readonly tree: PaneNode | null;
  readonly size: Size;
};

const mockBoxes = ({ tree, size }: MockParams): void => {
  const rects = paneRectsOf({ tree, ...size });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const id = this.getAttribute('data-pane-cell');
    const found = rects.find((entry) => entry.id === id);
    return found === undefined
      ? new DOMRect(0, 0, size.width, size.height)
      : new DOMRect(found.x, found.y, found.width, found.height);
  });
};

type PointParams = { readonly x: number; readonly y: number };

type RectEntry = Omit<PaneLeafRect, 'isTool'>;

type RectsParams = {
  readonly rects: ReadonlyArray<RectEntry>;
};

const sorted = ({ rects }: RectsParams): ReadonlyArray<RectEntry> =>
  [...rects].sort((first, second) => first.id.localeCompare(second.id));

type ExpectParams = {
  readonly actual: ReadonlyArray<RectEntry>;
  readonly wanted: ReadonlyArray<RectEntry>;
  readonly label: string;
};

const expectSameRects = ({ actual, wanted, label }: ExpectParams): void => {
  const first = sorted({ rects: actual });
  const second = sorted({ rects: wanted });
  expect(
    first.map((entry) => entry.id),
    label,
  ).toEqual(second.map((entry) => entry.id));
  first.forEach((entry, index) => {
    const other = second[index];
    expect(Math.abs(entry.x - (other?.x ?? NaN)), label).toBeLessThanOrEqual(TOLERANCE_PX);
    expect(Math.abs(entry.y - (other?.y ?? NaN)), label).toBeLessThanOrEqual(TOLERANCE_PX);
    expect(Math.abs(entry.width - (other?.width ?? NaN)), label).toBeLessThanOrEqual(TOLERANCE_PX);
    expect(Math.abs(entry.height - (other?.height ?? NaN)), label).toBeLessThanOrEqual(
      TOLERANCE_PX,
    );
  });
};

type CentreParams = { readonly rect: Size & PointParams };

const centreOf = ({ rect }: CentreParams): PointParams => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

type DragParams = {
  readonly layout: Layout;
  readonly draggedId: string;
};

const everyMarkCommits = async ({ layout, draggedId }: DragParams): Promise<number> => {
  const { tree, size } = layout;
  const seed = async (): Promise<void> => {
    useAppStore.setState({ shellStage: tree === null ? {} : { [HARBORLINE]: tree } });
    await setWorkspaceValue({
      db: storySqlite(),
      workspaceId: HARBORLINE,
      key: 'shell.stage',
      value: JSON.stringify({ v: 1, tree }),
    });
  };
  await seed();
  mockBoxes({ tree, size });
  render(<Harness tree={tree} />);
  const target = paneDropRegistry.current();
  if (target === null) {
    throw new Error('the stage registered no drop target');
  }
  const cells = target.cells();
  const set = paneMarksOf({
    cells,
    id: draggedId,
    judge: target.judge,
    landing: target.landing,
  });
  const before = paneRectsOf({ tree, ...size });
  let bars = 0;
  for (const mark of set.marks) {
    const label = `${layout.name}: ${draggedId} on ${mark.id}`;
    await seed();
    const point =
      mark.bar === null ? centreOf({ rect: mark.zone.rect }) : centreOf({ rect: mark.bar });
    const zone = paneZoneAt({ cells, seams: set.seams, ...point, previous: null });
    const hasPoint = zone !== null;
    expect(hasPoint, label).toBe(true);
    if (zone === null) {
      continue;
    }
    expect(target.judge({ id: draggedId, zone }).isAllowed, label).toBe(true);
    if (mark.bar !== null) {
      bars += 1;
      expect(zone, label).toEqual(mark.zone);
    }
    const landing = target.landing({ id: draggedId, zone });
    const isDone = await dropOnStage({ request: { id: draggedId, zone } });
    expect(isDone, label).toBe(true);
    const after = useAppStore.getState().shellStage[HARBORLINE] ?? null;
    if (after === null || tree === null) {
      continue;
    }
    const wanted =
      landing?.map(({ id, rect }) => ({ id, ...rect })) ??
      before.map((entry) =>
        zone.kind === 'swap' && entry.id === zone.targetId ? { ...entry, id: draggedId } : entry,
      );
    expectSameRects({ actual: paneRectsOf({ tree: after, ...size }), wanted, label });
  }
  return bars;
};

describe('every target the stage draws commits the layout its landing showed', () => {
  it.each(LAYOUTS)('$name, a session from the sidebar', async (layout) => {
    const bars = await everyMarkCommits({ layout, draggedId: OUTSIDE });
    if (layout.bars !== null) {
      expect(bars).toBe(layout.bars);
    }
  });

  it.each(LAYOUTS.filter((layout) => layout.tree !== null))(
    '$name, a cell moved inside the stage',
    async (layout) => {
      const ids = layout.tree === null ? [] : paneLeavesOf({ tree: layout.tree }).map((e) => e.id);
      for (const draggedId of ids) {
        await everyMarkCommits({ layout, draggedId });
        cleanup();
        vi.restoreAllMocks();
      }
    },
  );

  it('draws the merged gutter of two cells once, centred in the gap', async () => {
    const layout = LAYOUTS[1];
    if (layout === undefined) {
      throw new Error('layout missing');
    }
    useAppStore.setState({
      shellStage: layout.tree === null ? {} : { [HARBORLINE]: layout.tree },
    });
    mockBoxes({ tree: layout.tree, size: layout.size });
    render(<Harness tree={layout.tree} />);
    const target = paneDropRegistry.current();
    const cells = target?.cells() ?? [];
    const set =
      target === null
        ? { marks: [], seams: [] }
        : paneMarksOf({ cells, id: OUTSIDE, judge: target.judge, landing: target.landing });
    const seams = set.marks.filter((mark) => mark.isSeam);
    expect(seams).toHaveLength(1);
    const gap = (cells[0]?.rect.x ?? 0) + (cells[0]?.rect.width ?? 0) + 4;
    expect((seams[0]?.bar?.x ?? 0) + 1.5).toBeCloseTo(gap, 0);
    expect(set.marks.map((mark) => mark.id)).not.toContain(`${NOTIFY}:left`);
  });
});
