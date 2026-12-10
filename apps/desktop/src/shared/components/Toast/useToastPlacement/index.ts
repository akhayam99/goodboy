import { useEffect, useState } from 'react';
import { toastPlacementOf, type ToastPlacement, type ToastRect } from '../toastPlacementOf';

const NATIVE_VIEW = '[data-browser-view]';

const CORNER: ToastPlacement = { kind: 'corner' };

type RectParams = {
  readonly element: Element;
};

const rectOf = ({ element }: RectParams): ToastRect => {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return { left, right, top, bottom };
};

const placementNow = (): ToastPlacement => {
  const views = [...document.querySelectorAll(NATIVE_VIEW)]
    .map((element) => rectOf({ element }))
    .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
  return toastPlacementOf({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    views,
  });
};

type SameParams = {
  readonly a: ToastPlacement;
  readonly b: ToastPlacement;
};

const isSame = ({ a, b }: SameParams): boolean => JSON.stringify(a) === JSON.stringify(b);

type Params = {
  readonly isActive: boolean;
};

export const useToastPlacement = ({ isActive }: Params): ToastPlacement => {
  const [placement, setPlacement] = useState<ToastPlacement>(CORNER);

  useEffect(() => {
    if (!isActive) {
      setPlacement(CORNER);
      return;
    }
    let frame = 0;
    const watched = new Set<Element>();
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => schedule());
    const watch = (): void => {
      const next = new Set(document.querySelectorAll(NATIVE_VIEW));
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
    const run = (): void => {
      frame = 0;
      const next = placementNow();
      setPlacement((current) => (isSame({ a: current, b: next }) ? current : next));
      watch();
    };
    function schedule(): void {
      if (frame !== 0) {
        return;
      }
      frame = requestAnimationFrame(run);
    }
    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    run();
    return () => {
      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
      resizeObserver?.disconnect();
      mutations.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [isActive]);

  return placement;
};
