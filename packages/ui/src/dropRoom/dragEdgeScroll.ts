import type { DragPoint } from './createDragPoint';
import { dragEdgeStepOf } from './dragEdgeStepOf';

type Params = {
  readonly root: HTMLElement;
  readonly point: DragPoint;
  readonly onScroll: () => void;
};

const VIEWPORT_SELECTOR = '[data-scroll-viewport]';

export const dragEdgeScroll = ({ root, point, onScroll }: Params): (() => void) => {
  let frame = 0;
  const run = (): void => {
    frame = requestAnimationFrame(run);
    const { x, y } = point.get();
    Array.from(root.querySelectorAll<HTMLElement>(VIEWPORT_SELECTOR)).forEach((viewport) => {
      const { left, right, top, bottom } = viewport.getBoundingClientRect();
      const step = x < left || x > right ? 0 : dragEdgeStepOf({ y, top, bottom });
      if (step === 0) {
        return;
      }
      const before = viewport.scrollTop;
      viewport.scrollTop = before + step;
      if (viewport.scrollTop !== before) {
        onScroll();
      }
    });
  };
  frame = requestAnimationFrame(run);
  return () => cancelAnimationFrame(frame);
};
