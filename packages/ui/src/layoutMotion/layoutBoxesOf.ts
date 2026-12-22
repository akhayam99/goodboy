import type { PaneRect } from '../pane/paneTree';
import type { LayoutFrame } from './LayoutFrame';

type Params = {
  readonly frames: ReadonlyArray<LayoutFrame>;
};

export const layoutBoxesOf = ({ frames }: Params): ReadonlyMap<string, PaneRect> =>
  new Map(
    frames.flatMap((frame) => {
      const box = frame.element.getBoundingClientRect();
      const ref = frame.anchor.getBoundingClientRect();
      return box.width <= 0 && box.height <= 0
        ? []
        : [
            [
              frame.id,
              {
                x: box.left - (frame.isAnchoredRight ? ref.right : ref.left),
                y: box.top - (frame.isAnchoredBottom ? ref.bottom : ref.top),
                width: box.width,
                height: box.height,
              },
            ] as const,
          ];
    }),
  );
