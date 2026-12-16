import type { DockRect } from './dockDropZonesOf';

type Params = {
  readonly band: DockRect;
};

const BAR_PX = 3;
const END_INSET_PX = 12;
const EDGE_INSET_PX = 4;

export const dockFootBarOf = ({ band }: Params): DockRect => ({
  x: band.x + END_INSET_PX,
  y: band.y + band.height - EDGE_INSET_PX - BAR_PX,
  width: Math.max(0, band.width - END_INSET_PX * 2),
  height: BAR_PX,
});
