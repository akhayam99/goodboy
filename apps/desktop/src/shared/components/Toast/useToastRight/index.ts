import { useEffect, useState } from 'react';
import { TOAST_GUTTER_PX, toastRightOf, type ToastRect } from '../toastRightOf';

const NATIVE_VIEW = '[data-browser-view]';

const STACK = '[data-toast-stack]';

const rectOf = (element: Element): ToastRect => {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return { left, right, top, bottom };
};

const measureRight = (): number => {
  const stack = document.querySelector(STACK);
  if (stack === null) {
    return TOAST_GUTTER_PX;
  }
  const { top, bottom } = rectOf(stack);
  const views = [...document.querySelectorAll(NATIVE_VIEW)]
    .map(rectOf)
    .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
  return toastRightOf({ viewportWidth: window.innerWidth, stack: { top, bottom }, views });
};

type Params = {
  readonly isActive: boolean;
};

export const useToastRight = ({ isActive }: Params): number => {
  const [right, setRight] = useState(TOAST_GUTTER_PX);

  useEffect(() => {
    if (!isActive) {
      setRight(TOAST_GUTTER_PX);
      return;
    }
    let frame = 0;
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => schedule());
    const watched = new Set<Element>();
    const watch = (): void => {
      const next = new Set([
        ...document.querySelectorAll(NATIVE_VIEW),
        ...document.querySelectorAll(STACK),
      ]);
      for (const element of watched) {
        if (!next.has(element)) {
          resizeObserver?.unobserve(element);
          watched.delete(element);
        }
      }
      for (const element of next) {
        if (!watched.has(element)) {
          resizeObserver?.observe(element);
          watched.add(element);
        }
      }
    };
    const measure = (): void => {
      frame = 0;
      setRight(measureRight());
      watch();
    };
    function schedule(): void {
      if (frame !== 0) {
        return;
      }
      frame = requestAnimationFrame(measure);
    }
    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    measure();
    return () => {
      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
      resizeObserver?.disconnect();
      mutations.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [isActive]);

  return right;
};
