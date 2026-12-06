import type { DockRect } from './dockDropZonesOf';

type Params = {
  readonly element: Element;
};

export const dockRectOf = ({ element }: Params): DockRect => {
  const box = element.getBoundingClientRect();
  return { x: box.left, y: box.top, width: box.width, height: box.height };
};
