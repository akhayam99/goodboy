import type { DockRect } from './dockDropZonesOf';
import type { DockGhostPlace } from './dockGhostOf';
import type { DockPanePlace } from './dockPressOf';

export const DOCK_FOOT_GAP_PX = 16;

type Params = {
  readonly key: string;
  readonly bottomNow: ReadonlyArray<string>;
  readonly bottomAfter: ReadonlyArray<string>;
  readonly panes: ReadonlyArray<DockPanePlace>;
  readonly slot: DockRect;
  readonly page?: DockRect | null;
};

type UnionParams = {
  readonly rects: ReadonlyArray<DockRect>;
};

const unionOf = ({ rects }: UnionParams): DockRect | null => {
  const [first, ...rest] = rects;
  if (first === undefined) {
    return null;
  }
  return rest.reduce<DockRect>((box, rect) => {
    const x = Math.min(box.x, rect.x);
    const y = Math.min(box.y, rect.y);
    return {
      x,
      y,
      width: Math.max(box.x + box.width, rect.x + rect.width) - x,
      height: Math.max(box.y + box.height, rect.y + rect.height) - y,
    };
  }, first);
};

export const dockFootPlacesOf = ({
  key,
  bottomNow,
  bottomAfter,
  panes,
  slot,
  page = null,
}: Params): ReadonlyArray<DockGhostPlace> => {
  const current =
    unionOf({
      rects: panes.filter((pane) => bottomNow.includes(pane.key)).map((pane) => pane.rect),
    }) ?? slot;
  const region = page === null ? current : { ...current, x: page.x, width: page.width };
  const count = bottomAfter.length;
  const width = (region.width - DOCK_FOOT_GAP_PX * (count - 1)) / count;
  const isFromFoot = bottomNow.includes(key);
  return bottomAfter.flatMap((cell, index): ReadonlyArray<DockGhostPlace> =>
    cell === key || isFromFoot
      ? [
          {
            key: cell,
            rect: {
              x: region.x + index * (width + DOCK_FOOT_GAP_PX),
              y: region.y,
              width,
              height: region.height,
            },
          },
        ]
      : [],
  );
};
