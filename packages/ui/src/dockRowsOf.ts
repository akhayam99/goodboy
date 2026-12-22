import { DOCK_ROW_MIN_PX } from './dockRowMin';
import { DRAWER_GUTTER } from './drawerGeometry';

type Params = {
  readonly height: number;
  readonly topWeight: number;
  readonly bottomWeight: number;
};

export type DockRows = {
  readonly top: number;
  readonly bottom: number;
};

export const dockRowsOf = ({ height, topWeight, bottomWeight }: Params): DockRows => {
  const room = Math.max(0, height - DRAWER_GUTTER);
  const share = (room * topWeight) / (topWeight + bottomWeight);
  const top = Math.min(
    Math.max(share, DOCK_ROW_MIN_PX),
    Math.max(DOCK_ROW_MIN_PX, room - DOCK_ROW_MIN_PX),
  );
  return { top, bottom: Math.max(0, room - top) };
};
