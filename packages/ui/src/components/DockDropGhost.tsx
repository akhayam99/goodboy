import { useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { DockDragStore } from '../dockDragStore';
import type { DockDropZone, DockRect } from '../dockDropZonesOf';
import { dockFootBarOf } from '../dockFootBarOf';
import { dockRoomsOf } from '../dockRoomsOf';
import { dockTabInsertOf } from '../dockTabInsertOf';
import { DropChip } from '../dropRoom/DropChip';
import { DropMarks } from '../dropRoom/DropMarks';
import { dropQuietIdsOf } from '../dropRoom/dropQuietIdsOf';
import { dropRoomOf, type DropRoom } from '../dropRoom/dropRoomOf';
import { dropEdgeBarOf } from '../dropRoom/dropEdgeBarOf';
import type { DropMarkShape } from '../dropRoom/dropMarkShape';
import { useDropMakeRoom } from '../dropRoom/useDropMakeRoom';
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
  zone.placement === 'left' ||
  zone.placement === 'right' ||
  zone.placement === 'above' ||
  zone.placement === 'below'
    ? SIDES[zone.placement]
    : null;

const isFootRow = ({ zone }: SideParams): boolean =>
  zone.scope === 'foot' && zone.target.at === 'bottom';

type BarParams = SideParams & {
  readonly zones: ReadonlyArray<DockDropZone>;
};

type BarSpec = {
  readonly side: PaneSide;
  readonly rect: DockRect;
};

const dockBarOf = ({ zone, zones }: BarParams): BarSpec | null => {
  if (zone.scope === 'foot') {
    const isStageFoot =
      isFootRow({ zone }) && zone.id === 'foot:0' && !zones.some(({ id }) => id === 'foot:1');
    return isStageFoot ? { side: 'bottom', rect: dockFootBarOf({ band: zone.rect }) } : null;
  }
  const side = sideOf({ zone });
  return side === null ? null : { side, rect: dropEdgeBarOf({ bounds: zone.rect, side }) };
};

type FindParams = {
  readonly id: string;
};

const findPane = ({ id }: FindParams): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-dock-pane]')).find(
    (element) => element.dataset.dockPane === id,
  ) ?? null;

export const DockDropGhost = ({ store }: Props) => {
  const view = useSyncExternalStore((listener) => store.subscribe({ listener }), store.get);
  const hoveredZone = view?.zones.find((zone) => zone.id === view.hoverId) ?? null;
  const hoveredSide = hoveredZone === null ? null : sideOf({ zone: hoveredZone });
  const landing = view?.ghost?.rect ?? null;
  const places = view?.ghost?.places;
  const rooms: ReadonlyArray<DropRoom> =
    view === null || landing === null || hoveredZone === null || hoveredZone.scope === 'foot'
      ? []
      : places !== undefined && hoveredZone.placement !== 'merge'
        ? dockRoomsOf({ panes: view.panes, places, liftedKey: view.key })
        : hoveredSide === null
          ? []
          : dropRoomOf({
              cells: view.panes.map((pane) => ({ id: pane.key, rect: pane.rect })),
              landing,
              side: hoveredSide,
            });
  const find = useCallback(findPane, []);
  useDropMakeRoom({ rooms, find, isInstantRelease: view === null, isHandedOff: false });
  useDropSay({
    text: view === null || (view.isKeyboard && hoveredZone === null) ? null : view.status,
  });
  if (view === null) {
    return null;
  }
  const hovered = hoveredZone;
  const ghost = hovered === null ? null : (view.ghost?.rect ?? null);
  const drawn = new Set<string>(hovered === null ? [] : [JSON.stringify(hovered.layout)]);
  const bars = view.zones.flatMap((zone): ReadonlyArray<DropMarkShape> => {
    const bar = dockBarOf({ zone, zones: view.zones });
    if (bar === null || bar.rect.width <= 0 || bar.rect.height <= 0) {
      return [];
    }
    const shape = JSON.stringify(zone.layout);
    if (zone.id !== hovered?.id && drawn.has(shape)) {
      return [];
    }
    drawn.add(shape);
    return [{ kind: 'edge', id: zone.id, side: bar.side, rect: bar.rect }];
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
  const landingMarks = ((): ReadonlyArray<DropMarkShape> => {
    if (hovered === null || ghost === null || isFootRow({ zone: hovered })) {
      return [];
    }
    if (hovered.placement !== 'merge' || hovered.paneKey === null) {
      return [{ kind: 'landing', id: hovered.id, rect: ghost }];
    }
    if (view.isSwap) {
      return [{ kind: 'replace', id: hovered.id, rect: ghost }];
    }
    return [dockTabInsertOf({ id: hovered.id, paneKey: hovered.paneKey, rect: ghost })];
  })();
  const isLanded = landingMarks.length > 0 || (hovered !== null && isFootRow({ zone: hovered }));
  const edges = bars.filter((bar) => (bar.id === hovered?.id ? !isLanded : quiet.has(bar.id)));
  return createPortal(
    <div data-dock-drop="" className="pointer-events-none fixed inset-0 z-drag">
      <DropMarks marks={[...edges, ...landingMarks]} armedId={hovered?.id ?? null} />
      <DropChip
        x={view.x}
        y={view.y}
        title={view.title}
        sentence={ghost === null ? null : view.status}
      />
    </div>,
    document.body,
  );
};
