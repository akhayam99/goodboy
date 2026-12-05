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
  readonly headHeight?: number;
};

export type CanDropParams = DockLayout;

type Params = DockLayout & {
  readonly dragKey: string;
  readonly unit: DockMoveUnit;
  readonly panes: ReadonlyArray<PaneRect>;
  readonly dock: DockRect | null;
  readonly folded?: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly canDrop: (params: CanDropParams) => boolean;
};

export type DockZoneShared = Pick<
  Params,
  'dragKey' | 'unit' | 'columns' | 'groups' | 'bottom' | 'canDrop' | 'folded'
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

type SizeParams = {
  readonly value: number;
};

const DOCK_EDGE_PX = 140;
const SIDE_PX = 140;
const BAND_SHARE = 0.25;
const BAND_CAP_SHARE = 0.4;
const HEAD_CLEARANCE_PX = 24;
const FOOT_BAND_FLOOR_PX = 56;

const LAYER_DOCK = 3;
const LAYER_SIDE = 2;
const LAYER_BAND = 1;
const LAYER_MERGE = 0;

const roomOf = ({ value }: SizeParams): number => Math.max(0, value);

type TabTargetParams = {
  readonly key: string;
  readonly folded: DockZoneShared['folded'];
};

const tabTargetOf = ({ key, folded }: TabTargetParams): DockMoveTarget => {
  const keeps = folded?.[key] ?? [];
  return keeps.length === 0 ? { at: 'tab', key } : { at: 'tab', key, keeps };
};

export const dockZoneOf = ({ shared, candidate }: ZoneParams): DockDropZone | null => {
  const { dragKey, unit, columns, groups, bottom, canDrop } = shared;
  const layout = dockLayoutAfterMove({
    columns,
    groups,
    ...(bottom === undefined ? {} : { bottom }),
    key: dragKey,
    unit,
    target: candidate.target,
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
            rect: edgeRectOf({ dock, side: 'right' }),
          },
        }),
  ].filter((zone): zone is DockDropZone => zone !== null);
};

const paneZonesOf = ({
  shared,
  pane,
  isOwn,
  isFoldedHere,
}: PaneParams): ReadonlyArray<DockDropZone | null> => {
  const { key, rect, headHeight = 0 } = pane;
  const share = rect.height * BAND_SHARE;
  const cap = rect.height * BAND_CAP_SHARE;
  const topBand = Math.min(cap, Math.max(share, headHeight + HEAD_CLEARANCE_PX));
  const bottomBand = Math.min(cap, Math.max(share, FOOT_BAND_FLOOR_PX));
  const side = Math.min(SIDE_PX, rect.width / 4);
  const full = { paneKey: key } as const;
  const above = dockZoneOf({
    shared,
    candidate: {
      ...full,
      id: `above:${key}`,
      target: { at: 'above', key },
      placement: 'above',
      layer: LAYER_BAND,
      rect: { x: rect.x, y: rect.y, width: rect.width, height: topBand },
    },
  });
  const below = dockZoneOf({
    shared,
    candidate: {
      ...full,
      id: `below:${key}`,
      target: { at: 'below', key },
      placement: 'below',
      layer: LAYER_BAND,
      rect: {
        x: rect.x,
        y: rect.y + rect.height - bottomBand,
        width: rect.width,
        height: bottomBand,
      },
    },
  });
  const top = above === null ? rect.y : rect.y + topBand;
  const bottom = below === null ? rect.y + rect.height : rect.y + rect.height - bottomBand;
  const middle: DockRect = {
    x: rect.x,
    y: top,
    width: rect.width,
    height: roomOf({ value: bottom - top }),
  };
  const merge = isFoldedHere
    ? null
    : dockZoneOf({
        shared,
        candidate: {
          ...full,
          id: `merge:${key}`,
          target: tabTargetOf({ key, folded: shared.folded }),
          placement: 'merge',
          layer: LAYER_MERGE,
          rect: middle,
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
  return [tear[0] ?? null, above, merge, below, tear[1] ?? null];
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
}: Params): ReadonlyArray<DockDropZone> => {
  const shared: DockZoneShared = {
    dragKey,
    unit,
    columns,
    groups,
    ...(bottom === undefined ? {} : { bottom }),
    canDrop,
    folded,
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
