import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { DockDragStore } from '../dockDragStore';
import type { DockDropZone, DockRect } from '../dockDropZonesOf';
import { dockFollowRoomsOf } from '../dockFollowRoomsOf';
import { dockTabInsertOf } from '../dockTabInsertOf';
import { DropChip } from '../dropRoom/DropChip';
import { DropMarks } from '../dropRoom/DropMarks';
import { dropQuietIdsOf } from '../dropRoom/dropQuietIdsOf';
import { dropEdgeBarOf } from '../dropRoom/dropEdgeBarOf';
import type { DropMarkShape } from '../dropRoom/dropMarkShape';
import type { DropRoom } from '../dropRoom/DropRoom';
import { findDockFollowPane } from '../dropRoom/findDockFollowPane';
import { useDockLiveRooms } from '../dropRoom/useDockLiveRooms';
import { useDropMakeRoom } from '../dropRoom/useDropMakeRoom';
import { paneDropRegistry } from '../pane/paneDropTarget';
import { useDropSay } from '../dropRoom/useDropSay';
import type { PaneSide } from '../pane/paneTree';

type Props = {
  readonly store: DockDragStore;
};

type SideParams = {
  readonly zone: DockDropZone;
};

const SIDES = {
  left: 'left',
  right: 'right',
  above: 'top',
  below: 'bottom',
} as const satisfies Partial<Record<DockDropZone['placement'], PaneSide>>;

const sideOf = ({ zone }: SideParams): PaneSide | null =>
  zone.scope === 'foot' ? (zone.bar == null ? null : 'bottom') : zoneSideOf({ zone });

const zoneSideOf = ({ zone }: SideParams): PaneSide | null =>
  zone.placement === 'left' ||
  zone.placement === 'right' ||
  zone.placement === 'above' ||
  zone.placement === 'below'
    ? SIDES[zone.placement]
    : null;

const dockBarRectOf = ({ zone }: SideParams): DockRect | null => {
  const side = sideOf({ zone });
  if (side === null) {
    return null;
  }
  if (zone.bar != null) {
    return zone.bar;
  }
  return zone.scope === 'foot' ? null : dropEdgeBarOf({ bounds: zone.rect, side });
};

const dragShapeOf = ({ zone }: SideParams): string =>
  zone.scope === 'stage' || zone.bar != null ? zone.id : JSON.stringify(zone.layout);

const isFootRow = ({ zone }: SideParams): boolean =>
  zone.scope === 'foot' && zone.target.at === 'bottom';

type FindParams = {
  readonly id: string;
};

const NO_ROOMS: ReadonlyArray<DropRoom> = [];

export const DockDropGhost = ({ store }: Props) => {
  const view = useSyncExternalStore((listener) => store.subscribe({ listener }), store.get);
  const hoveredZone = view?.zones.find((zone) => zone.id === view.hoverId) ?? null;
  const landing = view?.ghost?.rect ?? null;
  const wasDroppingRef = useRef(false);
  if (view !== null) {
    wasDroppingRef.current = view.isDropping === true;
  }
  const isHandedOff = view === null && store.isHandedOff();
  const liveRooms = useDockLiveRooms({
    view,
    isMerge: hoveredZone?.placement === 'merge',
    isInstantRelease: wasDroppingRef.current && isHandedOff,
    isHandedOff,
  });
  const findCell = useCallback(
    ({ id }: FindParams) => paneDropRegistry.current()?.element({ id }) ?? null,
    [],
  );
  useDropMakeRoom({
    rooms:
      hoveredZone?.scope === 'stage' && landing !== null
        ? (hoveredZone.rooms ?? NO_ROOMS)
        : NO_ROOMS,
    find: findCell,
    isInstantRelease: wasDroppingRef.current && isHandedOff,
    isHandedOff,
  });
  const followWidth =
    hoveredZone?.scope === 'stage' && landing !== null ? (hoveredZone.pageMinWidth ?? null) : null;
  const liftedKey = view?.key ?? null;
  const followRooms = useMemo(
    () =>
      followWidth === null || liftedKey === null
        ? NO_ROOMS
        : dockFollowRoomsOf({ pageMinWidth: followWidth, without: liftedKey }),
    [followWidth, liftedKey],
  );
  useDropMakeRoom({
    rooms: followRooms,
    find: findDockFollowPane,
    isInstantRelease: wasDroppingRef.current && isHandedOff,
    isHandedOff,
    isSizeGridOwned: true,
  });
  useDropSay({
    text: view === null || (view.isKeyboard && hoveredZone === null) ? null : view.status,
  });
  if (view === null) {
    return null;
  }
  const hovered = hoveredZone;
  const ghost = hovered === null ? null : (view.ghost?.rect ?? null);
  const drawn = new Set<string>(hovered === null ? [] : [dragShapeOf({ zone: hovered })]);
  const bars = view.zones.flatMap((zone): ReadonlyArray<DropMarkShape> => {
    const rect = dockBarRectOf({ zone });
    const side = sideOf({ zone });
    if (rect === null || side === null || rect.width <= 0 || rect.height <= 0) {
      return [];
    }
    const shape = dragShapeOf({ zone });
    if (zone.id !== hovered?.id && drawn.has(shape)) {
      return [];
    }
    drawn.add(shape);
    return [{ kind: 'edge', id: zone.id, side, rect }];
  });
  const quiet = dropQuietIdsOf({
    items: bars.flatMap((bar) => {
      const zone = view.zones.find((candidate) => candidate.id === bar.id);
      return zone === undefined || bar.kind !== 'edge'
        ? []
        : [{ id: bar.id, ownerId: zone.paneKey, rect: bar.rect }];
    }),
    pointer: view.isKeyboard ? null : { x: view.x, y: view.y },
    ownerId:
      view.panes.find(
        ({ rect }) =>
          view.x >= rect.x &&
          view.x <= rect.x + rect.width &&
          view.y >= rect.y &&
          view.y <= rect.y + rect.height,
      )?.key ?? null,
    hoverId: hovered?.id ?? null,
  });
  const isLiftedLanded = liveRooms.some((room) => room.id === view.key);
  const landingMarks = ((): ReadonlyArray<DropMarkShape> => {
    if (hovered === null || ghost === null || isFootRow({ zone: hovered })) {
      return [];
    }
    if (hovered.placement !== 'merge' || hovered.paneKey === null) {
      return isLiftedLanded ? [] : [{ kind: 'landing', id: hovered.id, rect: ghost }];
    }
    if (view.isSwap) {
      return [{ kind: 'replace', id: hovered.id, rect: ghost }];
    }
    return [dockTabInsertOf({ id: hovered.id, paneKey: hovered.paneKey, rect: ghost })];
  })();
  const isLayoutShown =
    hovered !== null &&
    hovered.scope !== 'stage' &&
    hovered.placement !== 'merge' &&
    !view.isSwap &&
    (hovered.scope === 'foot'
      ? isFootRow({ zone: hovered }) || view.ghost?.hasBody === true
      : view.ghost?.places !== undefined);
  const isLanded =
    landingMarks.length > 0 || isLiftedLanded || (hovered !== null && isFootRow({ zone: hovered }));
  const edges = bars.filter((bar) => (bar.id === hovered?.id ? !isLanded : quiet.has(bar.id)));
  return createPortal(
    <div data-dock-drop="" className="pointer-events-none fixed inset-0 z-drag">
      <DropMarks marks={[...edges, ...landingMarks]} armedId={hovered?.id ?? null} />
      <DropChip
        x={view.x}
        y={view.y}
        title={view.title}
        sentence={ghost === null || isLayoutShown ? null : view.status}
      />
    </div>,
    document.body,
  );
};
