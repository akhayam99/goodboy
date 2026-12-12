import { useEffect, useRef, useState } from 'react';
import { TOAST_BASE_HEIGHTS, toastHeightsOf, type ToastHeights } from '../toastHeightsOf';
import {
  TOAST_GUTTER_PX,
  toastPlacementOf,
  type ToastPlacement,
  type ToastRect,
} from '../toastPlacementOf';

const NATIVE_VIEW = '[data-browser-view]';

const COVER = '[data-browser-cover]';

const HIDDEN_BRANCH = '[hidden], [inert], [aria-hidden="true"]';

const STACK = '[data-toast-stack]';

const CORNER: ToastPlacement = { kind: 'corner' };

type RectParams = {
  readonly element: Element;
};

const rectOf = ({ element }: RectParams): ToastRect => {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return { left, right, top, bottom };
};

type ElementParams = {
  readonly element: Element;
};

const isNativeSurface = ({ element }: ElementParams): boolean =>
  element.querySelector(COVER) === null && element.closest(HIDDEN_BRANCH) === null;

type NowParams = ToastHeights & {
  readonly bottom: number;
};

const placementNow = ({ bottom, stackHeight, cardHeight }: NowParams): ToastPlacement => {
  const views = [...document.querySelectorAll(NATIVE_VIEW)]
    .filter((element) => isNativeSurface({ element }))
    .map((element) => rectOf({ element }))
    .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
  return toastPlacementOf({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    bottom,
    stackHeight,
    cardHeight,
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
  readonly bottom: number | null;
};

export const useToastPlacement = ({ isActive, bottom }: Params): ToastPlacement => {
  const [placement, setPlacement] = useState<ToastPlacement>(CORNER);
  const heightsRef = useRef(TOAST_BASE_HEIGHTS);

  useEffect(() => {
    if (!isActive) {
      heightsRef.current = TOAST_BASE_HEIGHTS;
      setPlacement(CORNER);
      return;
    }
    let frame = 0;
    const watched = new Set<Element>();
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => schedule());
    const watch = (): void => {
      const next = new Set(document.querySelectorAll(`${NATIVE_VIEW}, ${STACK}`));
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
      heightsRef.current = toastHeightsOf({
        stack: document.querySelector(STACK),
        known: heightsRef.current,
      });
      const next = placementNow({ ...heightsRef.current, bottom: bottom ?? TOAST_GUTTER_PX });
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
  }, [isActive, bottom]);

  return placement;
};
