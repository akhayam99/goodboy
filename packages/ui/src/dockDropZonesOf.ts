import { dropSlotRectOf } from './dropRoom/dropSlotRectOf';
import { dockGroupLeadOf } from './dockGroupLeadOf';
import { dockLayoutAfterMove, type DockLayout } from './dockLayoutAfterMove';
import type { DockMoveTarget, DockMoveUnit } from './dockMoveTarget';

export type DockRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type DockZonePlacement = 'left' | 'right' | 'above' | 'below' | 'merge' | 'bottom';

export type DockZoneScope = 'dock' | 'panel' | 'foot';

export const DOCK_ZONE_LABELS: Readonly<Record<DockZonePlacement, string>> = {
  left: 'Place left',
  right: 'Place right',
  above: 'Place above',
  below: 'Place below',
  merge: 'Merge',
  bottom: 'Place at the bottom',
};

export type DockDropZone = {
  readonly id: string;
  readonly target: DockMoveTarget;
  readonly paneKey: string | null;
  readonly placement: DockZonePlacement;
  readonly scope: DockZoneScope;
  readonly layer: number;
  readonly rect: DockRect;
  readonly slot: DockRect | null;
  readonly label: string;
  readonly layout: DockLayout;
  readonly swap: DockLayout | null;
};

export type PaneRect = {
  readonly key: string;
  readonly rect: DockRect;
};

export type CanDropParams = DockLayout;

type Params = DockLayout & {
  readonly dragKey: string;
  readonly unit: DockMoveUnit;
  readonly panes: ReadonlyArray<PaneRect>;
  readonly dock: DockRect | null;
  readonly folded?: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly canDrop: (params: CanDropParams) => boolean;
  readonly isIncoming?: boolean;
};

export type DockZoneShared = Pick<
  Params,
  'dragKey' | 'unit' | 'columns' | 'groups' | 'bottom' | 'canDrop' | 'folded' | 'isIncoming'
>;

export type DockZoneCandidate = {
  readonly id: string;
  readonly target: DockMoveTarget;
  readonly paneKey: string | null;
  readonly placement: DockZonePlacement;
  readonly scope?: DockZoneScope;
  readonly layer: number;
  readonly rect: DockRect;
  readonly slot?: DockRect | null;
};

type ZoneParams = {
  readonly shared: DockZoneShared;
  readonly candidate: DockZoneCandidate;
};

type PaneParams = {
  readonly shared: DockZoneShared;
  readonly pane: PaneRect;
  readonly isOwn: boolean;
  readonly isFoldedHere: boolean;
};

type DockEdgeParams = {
  readonly shared: DockZoneShared;
  readonly dock: DockRect | null;
};

const DOCK_EDGE_PX = 140;
const SIDE_PX = 140;
const DOCK_HEAD_PX = 48;

const LAYER_DOCK = 3;
const LAYER_SIDE = 2;
const LAYER_HALF = 0;

type TabTargetParams = {
  readonly key: string;
  readonly folded: DockZoneShared['folded'];
};

const tabTargetOf = ({ key, folded }: TabTargetParams): DockMoveTarget => {
  const keeps = folded?.[key] ?? [];
  return keeps.length === 0 ? { at: 'tab', key } : { at: 'tab', key, keeps };
};

export const dockZoneOf = ({ shared, candidate }: ZoneParams): DockDropZone | null => {
  const { dragKey, unit, columns, groups, bottom, canDrop, isIncoming = false } = shared;
  const layout = dockLayoutAfterMove({
    columns,
    groups,
    ...(bottom === undefined ? {} : { bottom }),
    key: dragKey,
    unit,
    target: candidate.target,
    isIncoming,
  });
  if (layout === null || !canDrop(layout)) {
    return null;
  }
  const swap =
    candidate.placement === 'merge' && candidate.paneKey !== null
      ? dockLayoutAfterMove({
          columns,
          groups,
          ...(bottom === undefined ? {} : { bottom }),
          key: dragKey,
          unit,
          target: { at: 'swap', key: candidate.paneKey },
          isIncoming,
        })
      : null;
  return {
    ...candidate,
    scope: candidate.scope ?? (candidate.layer === LAYER_DOCK ? 'dock' : 'panel'),
    slot: candidate.slot ?? null,
    label: DOCK_ZONE_LABELS[candidate.placement],
    layout,
    swap: swap !== null && canDrop(swap) ? swap : null,
  };
};

type ShapeParams = {
  readonly zone: DockDropZone;
};

type EdgeParams = {
  readonly dock: DockRect;
  readonly side: 'left' | 'right';
};

const zoneShapeOf = ({ zone }: ShapeParams): string => JSON.stringify(zone.layout);

const edgeRectOf = ({ dock, side }: EdgeParams): DockRect => {
  const width = Math.min(DOCK_EDGE_PX, dock.width / 4);
  return {
    x: side === 'left' ? dock.x : dock.x + dock.width - width,
    y: dock.y,
    width,
    height: dock.height,
  };
};

const dockZonesOf = ({ shared, dock }: DockEdgeParams): ReadonlyArray<DockDropZone> => {
  if (dock === null) {
    return [];
  }
  const movingKey = dockGroupLeadOf({ groups: shared.groups, key: shared.dragKey });
  const moving = shared.unit === 'cell' && movingKey !== null ? movingKey : shared.dragKey;
  const first = shared.columns[0]?.find((key) => key !== moving);
  const last = shared.columns[shared.columns.length - 1]?.find((key) => key !== moving);
  const left = first === undefined ? null : { key: first, side: 'before' as const };
  const right = last === undefined ? null : { key: last, side: 'after' as const };
  const rightRect = edgeRectOf({ dock, side: 'right' });
  const column =
    right === null
      ? null
      : dockZoneOf({
          shared,
          candidate: {
            id: 'dock-right',
            target: { at: 'beside', ...right },
            paneKey: null,
            placement: 'right',
            layer: LAYER_DOCK,
            rect: rightRect,
          },
        });
  const stack =
    right === null || column !== null
      ? null
      : dockZoneOf({
          shared,
          candidate: {
            id: 'dock-right',
            target: { at: 'below', key: right.key },
            paneKey: null,
            placement: 'below',
            layer: LAYER_DOCK,
            rect: rightRect,
          },
        });
  return [
    left === null
      ? null
      : dockZoneOf({
          shared,
          candidate: {
            id: 'dock-left',
            target: { at: 'beside', ...left },
            paneKey: null,
            placement: 'left',
            layer: LAYER_DOCK,
            rect: edgeRectOf({ dock, side: 'left' }),
          },
        }),
    column,
    stack,
  ].filter((zone): zone is DockDropZone => zone !== null);
};

const paneZonesOf = ({
  shared,
  pane,
  isOwn,
  isFoldedHere,
}: PaneParams): ReadonlyArray<DockDropZone | null> => {
  const { key, rect } = pane;
  const half = rect.height / 2;
  const side = Math.min(SIDE_PX, rect.width / 4);
  const full = { paneKey: key } as const;
  const merge = isFoldedHere
    ? null
    : dockZoneOf({
        shared,
        candidate: {
          ...full,
          id: `merge:${key}`,
          target: tabTargetOf({ key, folded: shared.folded }),
          placement: 'merge',
          layer: LAYER_HALF,
          rect: { x: rect.x, y: rect.y, width: rect.width, height: half },
        },
      });
  const slot = dropSlotRectOf({
    bounds: { ...rect, y: rect.y + DOCK_HEAD_PX, height: rect.height - DOCK_HEAD_PX },
    side: 'top',
  });
  const above =
    slot.width > 0 && slot.height > 0
      ? dockZoneOf({
          shared,
          candidate: {
            ...full,
            id: `above:${key}`,
            target: { at: 'above', key },
            placement: 'above',
            layer: LAYER_SIDE,
            rect: slot,
          },
        })
      : null;
  const below = dockZoneOf({
    shared,
    candidate: {
      ...full,
      id: `below:${key}`,
      target: { at: 'below', key },
      placement: 'below',
      layer: LAYER_HALF,
      rect: { x: rect.x, y: rect.y + half, width: rect.width, height: rect.height - half },
    },
  });
  const tear = isOwn
    ? [
        dockZoneOf({
          shared,
          candidate: {
            ...full,
            id: `before:${key}`,
            target: { at: 'beside', key, side: 'before' },
            placement: 'left',
            layer: LAYER_SIDE,
            rect: { x: rect.x, y: rect.y, width: side, height: rect.height },
          },
        }),
        dockZoneOf({
          shared,
          candidate: {
            ...full,
            id: `after:${key}`,
            target: { at: 'beside', key, side: 'after' },
            placement: 'right',
            layer: LAYER_SIDE,
            rect: { x: rect.x + rect.width - side, y: rect.y, width: side, height: rect.height },
          },
        }),
      ]
    : [];
  return [tear[0] ?? null, merge, above, below, tear[1] ?? null];
};

export const dockDropZonesOf = ({
  dragKey,
  unit,
  columns,
  groups,
  bottom,
  panes,
  dock,
  folded,
  canDrop,
  isIncoming = false,
}: Params): ReadonlyArray<DockDropZone> => {
  const shared: DockZoneShared = {
    dragKey,
    unit,
    columns,
    groups,
    ...(bottom === undefined ? {} : { bottom }),
    canDrop,
    folded,
    isIncoming,
  };
  const edges = dockZonesOf({ shared, dock });
  const taken = new Set(edges.map((zone) => zoneShapeOf({ zone })));
  const lead = dockGroupLeadOf({ groups, key: dragKey });
  const ordered = [...panes].sort((a, b) =>
    a.rect.x === b.rect.x ? a.rect.y - b.rect.y : a.rect.x - b.rect.x,
  );
  const inPanes = ordered
    .flatMap((pane) => {
      const isFoldedHere = unit === 'panel' && folded?.[pane.key]?.includes(dragKey) === true;
      return paneZonesOf({
        shared,
        pane,
        isOwn: unit === 'panel' && (lead === pane.key || isFoldedHere),
        isFoldedHere,
      });
    })
    .filter((zone): zone is DockDropZone => zone !== null)
    .filter((zone) => zone.layer !== LAYER_SIDE || !taken.has(zoneShapeOf({ zone })));
  const left = edges.find((zone) => zone.id === 'dock-left');
  const right = edges.find((zone) => zone.id === 'dock-right');
  return [
    ...(left === undefined ? [] : [left]),
    ...inPanes,
    ...(right === undefined ? [] : [right]),
  ];
};
