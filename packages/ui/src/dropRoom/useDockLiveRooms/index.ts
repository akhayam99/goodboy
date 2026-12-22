import { useCallback, useEffect, useMemo } from 'react';
import type { DockDragView } from '../../dockDragStore';
import { DOCK_LIVE_CELL_PREFIX, DOCK_LIVE_PAGE_ID } from '../../dockLiveFramesOf';
import { dockRoomsOf } from '../../dockRoomsOf';
import { paneDropRegistry } from '../../pane/paneDropTarget';
import type { DropRoom } from '../DropRoom';
import { useDropMakeRoom } from '../useDropMakeRoom';

type Params = {
  readonly view: DockDragView | null;
  readonly isMerge: boolean;
  readonly isInstantRelease: boolean;
  readonly isHandedOff: boolean;
};

type FindParams = {
  readonly id: string;
};

const NO_ROOMS: ReadonlyArray<DropRoom> = [];

const findPane = ({ id }: FindParams): HTMLElement | null =>
  Array.from(
    document.querySelectorAll<HTMLElement>('[data-dock-pane], [data-dock-bottom-pane]'),
  ).find((element) => (element.dataset.dockPane ?? element.dataset.dockBottomPane) === id) ?? null;

const find = ({ id }: FindParams): HTMLElement | null => {
  if (id === DOCK_LIVE_PAGE_ID) {
    return document.querySelector<HTMLElement>('[data-drawer-main]');
  }
  return id.startsWith(DOCK_LIVE_CELL_PREFIX)
    ? (paneDropRegistry.current()?.element({ id: id.slice(DOCK_LIVE_CELL_PREFIX.length) }) ?? null)
    : findPane({ id });
};

export const useDockLiveRooms = ({
  view,
  isMerge,
  isInstantRelease,
  isHandedOff,
}: Params): ReadonlyArray<DropRoom> => {
  const places = view?.ghost?.places;
  const frames = view?.ghost?.frames;
  const panes = view?.panes;
  const liftedKey = view?.key ?? null;
  const rooms = useMemo(
    () =>
      panes === undefined || places === undefined || isMerge
        ? (frames ?? NO_ROOMS)
        : [
            ...dockRoomsOf({ panes, places }).filter(
              (room) =>
                room.id !== liftedKey ||
                findPane({ id: room.id })?.hasAttribute('data-dock-lifted') === true,
            ),
            ...(frames ?? NO_ROOMS),
          ],
    [panes, places, frames, isMerge, liftedKey],
  );
  const findRoom = useCallback(find, []);
  useDropMakeRoom({
    rooms,
    find: findRoom,
    isInstantRelease,
    isHandedOff,
    isSizeGridOwned: true,
  });
  const isLiftedLanded = liftedKey !== null && rooms.some((room) => room.id === liftedKey);
  useEffect(() => {
    const element = isLiftedLanded && liftedKey !== null ? findPane({ id: liftedKey }) : null;
    element?.setAttribute('data-dock-landed', '');
    return () => element?.removeAttribute('data-dock-landed');
  }, [isLiftedLanded, liftedKey]);
  return rooms;
};
