import type { FloatingRect } from './placeFloating';

const NATIVE_VIEW = '[data-browser-view]';

const OUT_OF_SIGHT = '[hidden], [inert], [aria-hidden="true"]';

const UNDER_A_PAGE =
  '[data-browser-cover="page"], [data-browser-cover="dialog"], [data-browser-cover="drag"]';

export const nativeViewRects = (): ReadonlyArray<FloatingRect> =>
  typeof document === 'undefined'
    ? []
    : [...document.querySelectorAll(NATIVE_VIEW)]
        .filter(
          (view) =>
            view.closest(OUT_OF_SIGHT) === null && view.querySelector(UNDER_A_PAGE) === null,
        )
        .map((view) => view.getBoundingClientRect())
        .filter((rect) => rect.width > 0 && rect.height > 0);
