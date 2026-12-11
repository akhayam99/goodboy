import { canAnimate } from './canAnimate';

type Params = {
  readonly root: HTMLElement;
  readonly selector: string;
  readonly change: () => void;
  readonly duration: number;
  readonly easing: string;
};

type Before = {
  readonly element: HTMLElement;
  readonly rect: DOMRect;
};

export const flipElements = ({
  root,
  selector,
  change,
  duration,
  easing,
}: Params): ReadonlyArray<Animation> => {
  const isAnimated = typeof root.animate === 'function' && canAnimate({ element: root });
  const befores: ReadonlyArray<Before> = isAnimated
    ? [...root.querySelectorAll<HTMLElement>(selector)].map((element) => ({
        element,
        rect: element.getBoundingClientRect(),
      }))
    : [];
  change();
  return befores.flatMap(({ element, rect }) => {
    if (!element.isConnected || element.offsetParent === null) {
      return [];
    }
    const after = element.getBoundingClientRect();
    const dx = rect.left - after.left;
    const dy = rect.top - after.top;
    const scale = after.height > 0 ? rect.height / after.height : 1;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(scale - 1) < 0.02) {
      return [];
    }
    return [
      element.animate(
        [
          { transformOrigin: 'left top', transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
          { transformOrigin: 'left top', transform: 'none' },
        ],
        { duration, easing },
      ),
    ];
  });
};
