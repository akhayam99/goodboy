import { useCallback, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../cn';
import { DropSlot } from '../dropRoom/DropSlot';
import { useDropMakeRoom } from '../dropRoom/useDropMakeRoom';
import { DROP_CHIP_SURFACE } from '../dropChipSurface';
import { paneDragStore } from './paneDragStore';
import { paneDropRegistry } from './paneDropTarget';
import { paneRoomsOf } from './paneRoomsOf';
import type { PaneRect } from './paneTree';

const INSET_PX = 5;

type InsetParams = {
  readonly rect: PaneRect;
};

const insetOf = ({ rect }: InsetParams): PaneRect => ({
  x: rect.x + INSET_PX,
  y: rect.y + INSET_PX,
  width: Math.max(0, rect.width - INSET_PX * 2),
  height: Math.max(0, rect.height - INSET_PX * 2),
});

type StyleParams = {
  readonly rect: PaneRect;
};

const styleOf = ({ rect }: StyleParams) => ({
  left: rect.x,
  top: rect.y,
  width: rect.width,
  height: rect.height,
});

type FindParams = {
  readonly id: string;
};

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
  useDropMakeRoom({
    rooms,
    find,
    isInstantRelease: wasDroppingRef.current,
    isHandedOff: view === null && paneDragStore.isHandedOff(),
  });
  if (view === null) {
    return null;
  }
  const { zone } = view;
  const isRefused = zone !== null && view.label === null;
  const message = view.label ?? view.sentence;
  const anchorId = zone === null ? null : zone.kind === 'swap' ? zone.targetId : zone.anchorId;
  const movedIds = new Set(rooms.map((room) => room.id));
  const landed = view.landing?.find((entry) => entry.id === view.id)?.rect ?? null;
  const ghostRect = landed ?? zone?.rect ?? null;
  const spots = view.spots.filter(
    (spot) =>
      !movedIds.has(spot.anchorId) &&
      !(view.landing !== null && spot.anchorId === anchorId) &&
      !(
        zone !== null &&
        spot.anchorId === anchorId &&
        spot.side === (zone.kind === 'edge' ? zone.side : null)
      ),
  );
  return createPortal(
    <div data-pane-drop="" className="pointer-events-none fixed inset-0 z-drag">
      {view.stage === null ? null : (
        <div
          data-pane-veil=""
          style={styleOf({ rect: view.stage })}
          className="absolute bg-hover"
        />
      )}
      {spots.map((spot) => (
        <DropSlot
          key={`${spot.anchorId}:${spot.side ?? 'swap'}`}
          rect={spot.rect}
          side={spot.side}
        />
      ))}
      {zone === null || ghostRect === null ? null : (
        <div
          data-pane-ghost={zone.kind}
          data-pane-refused={isRefused ? '' : undefined}
          style={styleOf({ rect: insetOf({ rect: ghostRect }) })}
          className={cn(
            'absolute flex items-center justify-center',
            isRefused ? 'drop-zone' : 'drop-ghost',
          )}
        >
          {message === null ? null : (
            <div
              data-pane-chip=""
              className={cn(
                DROP_CHIP_SURFACE,
                'flex max-w-[80%] flex-col items-center gap-1 rounded-lg px-3 py-2 text-center',
              )}
            >
              <span className="max-w-full truncate text-ui text-foreground">{view.title}</span>
              <span className="text-meta text-muted-foreground">{message}</span>
            </div>
          )}
        </div>
      )}
      {zone === null ? (
        <div
          data-pane-follow=""
          style={{ left: view.x + 18, top: view.y + 34 }}
          className={cn(
            DROP_CHIP_SURFACE,
            'absolute max-w-60 truncate rounded-lg px-3 py-1 text-meta text-foreground',
          )}
        >
          {view.title}
        </div>
      ) : null}
      <p data-pane-status="" role="status" aria-live="polite" className="sr-only">
        {message ?? view.title}
      </p>
    </div>,
    document.body,
  );
};
