import { useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { DockDragStore } from '../dockDragStore';
import type { DockDropZone, DockRect } from '../dockDropZonesOf';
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

const dockBarRectOf = ({ zone }: SideParams): DockRect | null => {
  const side = sideOf({ zone });
  if (side === null || zone.scope === 'foot') {
    return null;
  }
  return dropEdgeBarOf({ bounds: zone.rect, side });
};

const isFootRow = ({ zone }: SideParams): boolean =>
  zone.scope === 'foot' && zone.target.at === 'bottom';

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
  const rooms: ReadonlyArray<DropRoom> =
    view === null || hoveredSide === null || landing === null || hoveredZone?.scope === 'foot'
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
    const rect = dockBarRectOf({ zone });
    const side = sideOf({ zone });
    if (rect === null || side === null || rect.width <= 0 || rect.height <= 0) {
      return [];
    }
    const shape = JSON.stringify(zone.layout);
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
  const edges = bars.filter((bar) => bar.id === hovered?.id || quiet.has(bar.id));
  const landingMarks: ReadonlyArray<DropMarkShape> =
    hovered === null || ghost === null || isFootRow({ zone: hovered })
      ? []
      : [{ kind: 'landing', id: hovered.id, rect: ghost }];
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
