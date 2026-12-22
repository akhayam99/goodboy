import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { dockFollowRoomsOf } from '../dockFollowRoomsOf';
import { DropChip } from '../dropRoom/DropChip';
import { DropMarks } from '../dropRoom/DropMarks';
import type { DropMarkShape } from '../dropRoom/dropMarkShape';
import type { DropRoom } from '../dropRoom/DropRoom';
import { findDockFollowPane } from '../dropRoom/findDockFollowPane';
import { useDropMakeRoom } from '../dropRoom/useDropMakeRoom';
import { useDropRefusalDwell } from '../dropRoom/useDropRefusalDwell';
import { useDropSay } from '../dropRoom/useDropSay';
import { paneDragStore } from './paneDragStore';
import { paneDropRegistry } from './paneDropTarget';
import { paneRoomsOf } from './paneRoomsOf';

type FindParams = {
  readonly id: string;
};

const NO_ROOMS: ReadonlyArray<DropRoom> = [];

export const PaneDropGhost = () => {
  const view = useSyncExternalStore(
    (listener) => paneDragStore.subscribe({ listener }),
    paneDragStore.get,
  );
  const wasDroppingRef = useRef(false);
  if (view !== null) {
    wasDroppingRef.current = view.isDropping;
  }
  const find = useCallback(
    ({ id }: FindParams) => paneDropRegistry.current()?.element({ id }) ?? null,
    [],
  );
  const rooms = paneRoomsOf({ view });
  const isHandedOff = view === null && paneDragStore.isHandedOff();
  useDropMakeRoom({
    rooms,
    find,
    isInstantRelease: wasDroppingRef.current,
    isHandedOff,
  });
  const zone = view?.zone ?? null;
  const draggedId = view?.id ?? null;
  const hasLanding = view?.landing != null;
  const dockRooms = useMemo(() => {
    if (draggedId === null || zone === null || !hasLanding) {
      return NO_ROOMS;
    }
    const pageMinWidth =
      paneDropRegistry.current()?.pageMinWidth?.({ id: draggedId, zone }) ?? null;
    return pageMinWidth === null ? NO_ROOMS : dockFollowRoomsOf({ pageMinWidth });
  }, [draggedId, zone, hasLanding]);
  useDropMakeRoom({
    rooms: dockRooms,
    find: findDockFollowPane,
    isInstantRelease: wasDroppingRef.current,
    isHandedOff,
    isSizeGridOwned: true,
  });
  const isRefused = zone !== null && view?.label === null;
  const refusalKey =
    zone === null || !isRefused
      ? null
      : zone.kind === 'swap'
        ? zone.targetId
        : `${zone.anchorId}:${zone.side}`;
  const hasDwelt = useDropRefusalDwell({ key: refusalKey });
  const sentence =
    view === null ? null : isRefused ? (hasDwelt ? view.sentence : null) : view.label;
  useDropSay({
    text: view === null || (view.isKeyboard && zone === null) ? null : (sentence ?? view.title),
  });
  if (view === null) {
    return null;
  }
  const anchorId = zone === null ? null : zone.kind === 'swap' ? zone.targetId : zone.anchorId;
  const movedIds = new Set(rooms.map((room) => room.id));
  const landed = view.landing?.find((entry) => entry.id === view.id)?.rect ?? null;
  const isLiftedLanded = rooms.some((room) => room.id === view.id);
  const armedId = zone === null || zone.kind === 'swap' ? null : `${zone.anchorId}:${zone.side}`;
  const edges = view.marks.flatMap((mark): ReadonlyArray<DropMarkShape> => {
    if (mark.bar === null || mark.zone.kind !== 'edge' || movedIds.has(mark.zone.anchorId)) {
      return [];
    }
    if (mark.id === armedId && !isRefused) {
      return [];
    }
    const isSibling =
      !isRefused && !mark.isSeam && mark.zone.anchorId === anchorId && mark.id !== armedId;
    return isSibling ? [] : [{ kind: 'edge', id: mark.id, side: mark.zone.side, rect: mark.bar }];
  });
  const marks: ReadonlyArray<DropMarkShape> = [
    ...edges,
    ...(zone === null || isRefused || (zone.kind !== 'swap' && isLiftedLanded)
      ? []
      : [
          zone.kind === 'swap'
            ? { kind: 'replace' as const, id: zone.targetId, rect: zone.rect }
            : { kind: 'landing' as const, id: armedId ?? '', rect: landed ?? zone.rect },
        ]),
  ];
  return createPortal(
    <div data-pane-drop="" className="pointer-events-none fixed inset-0 z-drag">
      <DropMarks marks={marks} armedId={armedId} />
      <DropChip
        x={view.x}
        y={view.y}
        title={view.title}
        sentence={zone === null ? null : sentence}
      />
    </div>,
    document.body,
  );
};
