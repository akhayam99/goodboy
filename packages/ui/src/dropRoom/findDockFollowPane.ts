import { DOCK_FOLLOW_PREFIX } from '../dockFollowRoomsOf';

type Params = {
  readonly id: string;
};

export const findDockFollowPane = ({ id }: Params): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-dock-pane]')).find(
    (element) => `${DOCK_FOLLOW_PREFIX}${element.dataset.dockPane}` === id,
  ) ?? null;
