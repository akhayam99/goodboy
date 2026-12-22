import { useCallback, useMemo } from 'react';
import type { PaneRect } from '../../pane/paneTree';
import { dockRoomsOf } from '../../dockRoomsOf';
import type { DockGhostPlace } from '../../dockGhostOf';
import type { DropRoom } from '../DropRoom';
import { useDropMakeRoom } from '../useDropMakeRoom';

type PaneCell = {
  readonly key: string;
  readonly rect: PaneRect;
};

type Params = {
  readonly panes: ReadonlyArray<PaneCell> | null;
  readonly places?: ReadonlyArray<DockGhostPlace> | null;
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

export const useDockPaneRoom = ({ panes, places = null, isInstantRelease }: Params): void => {
  const rooms = useMemo(
    () => (panes === null || places === null ? NO_ROOMS : dockRoomsOf({ panes, places })),
    [panes, places],
  );
  const find = useCallback(findPane, []);
  useDropMakeRoom({ rooms, find, isInstantRelease, isHandedOff: false });
};
