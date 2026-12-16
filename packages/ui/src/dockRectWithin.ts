import type { DockRect } from './dockDropZonesOf';

type Params = {
  readonly inner: DockRect;
  readonly outer: DockRect;
};

export const dockRectWithin = ({ inner, outer }: Params): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;
