import type { DockFoot } from './dockFootZonesOf';
import type { DockRect } from './dockDropZonesOf';
import { DOCK_BOTTOM_HEIGHT_PX } from './dockGridCap';

type Params = {
  readonly root: HTMLElement;
  readonly height: number | null;
};

type ElementParams = {
  readonly element: Element;
};

type UnionParams = {
  readonly rects: ReadonlyArray<DockRect>;
};

const footRectOf = ({ element }: ElementParams): DockRect => {
  const box = element.getBoundingClientRect();
  return { x: box.left, y: box.top, width: box.width, height: box.height };
};

const unionOf = ({ rects }: UnionParams): DockRect | null => {
  if (rects.length === 0) {
    return null;
  }
  const left = Math.min(...rects.map((rect) => rect.x));
  const top = Math.min(...rects.map((rect) => rect.y));
  const right = Math.max(...rects.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
};

export const dockFootOf = ({ root, height }: Params): DockFoot | null => {
  const page = root.querySelector('[data-drawer-main]');
  if (page === null) {
    return null;
  }
  const cells = Array.from(root.querySelectorAll<HTMLElement>('[data-dock-bottom-pane]')).map(
    (element) => ({ key: element.dataset.dockBottomPane ?? '', rect: footRectOf({ element }) }),
  );
  const region = unionOf({ rects: cells.map((cell) => cell.rect) });
  return {
    page: footRectOf({ element: page }),
    region: region === null || region.height < 1 ? null : region,
    cells,
    height: height ?? DOCK_BOTTOM_HEIGHT_PX.fallback,
    stageCells: page.querySelectorAll('[data-pane-cell], [data-pane-guest]').length,
  };
};
