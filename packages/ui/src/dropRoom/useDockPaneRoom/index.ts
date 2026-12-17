import { useCallback, useMemo } from 'react';
import type { PaneRect, PaneSide } from '../../pane/paneTree';
import { dockRoomsOf } from '../../dockRoomsOf';
import type { DockGhostPlace } from '../../dockGhostOf';
import { dropRoomOf, type DropRoom } from '../dropRoomOf';
import { useDropMakeRoom } from '../useDropMakeRoom';

type PaneCell = {
  readonly key: string;
  readonly rect: PaneRect;
};

type Params = {
  readonly panes: ReadonlyArray<PaneCell> | null;
  readonly landing: PaneRect | null;
  readonly side: PaneSide | null;
  readonly places?: ReadonlyArray<DockGhostPlace>;
  readonly liftedKey?: string | null;
  readonly isInstantRelease: boolean;
};

type FindParams = {
  readonly id: string;
};

const findPane = ({ id }: FindParams): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-dock-pane]')).find(
    (element) => element.dataset.dockPane === id,
  ) ?? null;

const NO_ROOMS: ReadonlyArray<DropRoom> = [];

export const useDockPaneRoom = ({
  panes,
  landing,
  side,
  places,
  liftedKey,
  isInstantRelease,
}: Params): void => {
  const rooms = useMemo(
    () =>
      panes === null || landing === null
        ? NO_ROOMS
        : places !== undefined && liftedKey != null
          ? dockRoomsOf({ panes, places, liftedKey })
          : side === null
            ? NO_ROOMS
            : dropRoomOf({
                cells: panes.map((pane) => ({ id: pane.key, rect: pane.rect })),
                landing,
                side,
              }),
    [panes, landing, side, places, liftedKey],
  );
  const find = useCallback(findPane, []);
  useDropMakeRoom({ rooms, find, isInstantRelease, isHandedOff: false });
};
