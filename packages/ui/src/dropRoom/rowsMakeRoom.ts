import { DURATION_BASE_MS } from '../motionTimings';
import { prefersReducedMotion } from '../prefersReducedMotion';
import { DROP_EASE } from './dropEase';

type Params = {
  readonly root: HTMLElement;
  readonly selector: string;
};

type ElementParams = {
  readonly element: HTMLElement;
};

export type RowsRoom = {
  readonly release: () => void;
};

const SLOT_SELECTOR = '[data-row-slot]';
const MOVE_PX = 0.5;

export const rowsMakeRoom = ({ root, selector }: Params): RowsRoom => {
  const tops = new Map<HTMLElement, number>();
  const moves = new Map<HTMLElement, Animation>();

  const shiftOf = ({ element }: ElementParams): number => {
    if (moves.get(element)?.playState !== 'running') {
      return 0;
    }
    const { transform } = getComputedStyle(element);
    return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
  };

  const measured = () =>
    Array.from(root.querySelectorAll<HTMLElement>(selector)).map((element) => {
      const shift = shiftOf({ element });
      return { element, shift, top: element.getBoundingClientRect().top - shift };
    });

  const remember = (): void => {
    const rows = measured();
    tops.clear();
    rows.forEach(({ element, top }) => tops.set(element, top));
  };

  const move = (): void => {
    const isStill = prefersReducedMotion();
    const rows = measured().map((row) => ({ ...row, known: tops.get(row.element) ?? row.top }));
    tops.clear();
    rows.forEach(({ element, top, shift, known }) => {
      tops.set(element, top);
      if (Math.abs(known - top) < MOVE_PX) {
        return;
      }
      if (isStill || element.matches(SLOT_SELECTOR) || typeof element.animate !== 'function') {
        return;
      }
      const from = known + shift - top;
      moves.set(
        element,
        element.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], {
          duration: DURATION_BASE_MS,
          easing: DROP_EASE,
        }),
      );
    });
  };

  const observer = new MutationObserver(move);
  const listeners = new AbortController();
  remember();
  observer.observe(root, { childList: true, subtree: true });
  root.addEventListener('scroll', remember, { capture: true, signal: listeners.signal });
  return {
    release: () => {
      observer.disconnect();
      listeners.abort();
      tops.clear();
    },
  };
};
