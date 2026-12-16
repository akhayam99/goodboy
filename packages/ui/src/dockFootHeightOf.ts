import { DOCK_BOTTOM_HEIGHT_PX } from './dockGridCap';
import { SHELL_GUTTER_PX } from './frameGeometry';

type Params = {
  readonly value: number;
  readonly room: number | null;
};

export const dockFootHeightOf = ({ value, room }: Params): number => {
  const max =
    room === null
      ? Number.POSITIVE_INFINITY
      : Math.max(DOCK_BOTTOM_HEIGHT_PX.min, room - DOCK_BOTTOM_HEIGHT_PX.pageMin - SHELL_GUTTER_PX);
  return Math.round(Math.max(DOCK_BOTTOM_HEIGHT_PX.min, Math.min(max, value)));
};
