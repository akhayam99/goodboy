import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { panelStepOf } from './panelStepOf';

type Params = {
  readonly panelRef: RefObject<HTMLElement | null>;
};

type Focused = {
  readonly element: HTMLElement;
  readonly index: number;
};

const FIRST_ACTION = '[data-pull-row] button';

const dialogOf = ({ panelRef }: Params): HTMLElement | null =>
  panelRef.current?.closest<HTMLElement>('[role="dialog"]') ?? null;

const stopsOf = ({ panelRef }: Params): ReadonlyArray<HTMLElement> => [
  ...(dialogOf({ panelRef })?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? []),
];

export const usePanelFocus = ({ panelRef }: Params): void => {
  const focusedRef = useRef<Focused | null>(null);

  useEffect(() => {
    const dialog = dialogOf({ panelRef });
    if (dialog === null) {
      return;
    }
    const onFocus = ({ target }: FocusEvent) => {
      if (target instanceof HTMLElement) {
        focusedRef.current = { element: target, index: stopsOf({ panelRef }).indexOf(target) };
      }
    };
    const listening = new AbortController();
    const { signal } = listening;
    dialog.addEventListener('focusin', onFocus, { signal });
    dialog.addEventListener(
      'keydown',
      (event) => {
        const stops = stopsOf({ panelRef });
        const next = panelStepOf({
          event,
          from: stops.findIndex((stop) => stop === document.activeElement),
          count: stops.length,
        });
        if (next === null) {
          return;
        }
        event.preventDefault();
        stops[next]?.focus();
      },
      { signal },
    );
    const first = dialog.querySelector<HTMLElement>(FIRST_ACTION) ?? stopsOf({ panelRef })[0];
    first?.focus({ preventScroll: true });
    return () => listening.abort();
  }, [panelRef]);

  useLayoutEffect(() => {
    const focused = focusedRef.current;
    if (
      focused === null ||
      focused.element.isConnected ||
      document.activeElement !== document.body
    ) {
      return;
    }
    const stops = stopsOf({ panelRef });
    stops[Math.min(focused.index, stops.length - 1)]?.focus({ preventScroll: true });
  });
};
