import { useCallback, useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import type { DecisionDesk, DeskView } from '../../decisionDesk';
import { isDecisionInView } from '../../isDecisionInView';

type Params = {
  readonly desk: DecisionDesk;
  readonly scrollerRef: RefObject<HTMLElement | null>;
};

export type OffscreenDecision = Readonly<{
  view: DeskView;
  isAbove: boolean;
}>;

type Side = 'above' | 'below';

export const useDecisionOffscreen = ({ desk, scrollerRef }: Params): OffscreenDecision | null => {
  const subscribe = useCallback((listener: () => void) => desk.subscribe({ listener }), [desk]);
  const view = useSyncExternalStore(subscribe, desk.view);
  const views = useSyncExternalStore(subscribe, desk.views);
  const element = view?.element ?? null;
  const [side, setSide] = useState<Side | null>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller === null || element === null) {
      setSide(null);
      return undefined;
    }
    const measure = (): void => {
      const box = scroller.getBoundingClientRect();
      for (const { id, element: each } of views) {
        const card = each.getBoundingClientRect();
        const isInView = isDecisionInView({ card, view: box });
        desk.setInView({ id, isInView });
        if (each === element) {
          setSide(isInView ? null : card.top < box.top ? 'above' : 'below');
        }
      }
    };
    let frame: number | null = null;
    const schedule = (): void => {
      frame ??= requestAnimationFrame(() => {
        frame = null;
        measure();
      });
    };
    measure();
    scroller.addEventListener('scroll', schedule, { passive: true });
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    resized?.observe(scroller);
    views.forEach((each) => resized?.observe(each.element));
    const content = scroller.querySelector('[data-scroll-content]');
    if (content !== null) {
      resized?.observe(content);
    }
    return () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
      scroller.removeEventListener('scroll', schedule);
      resized?.disconnect();
    };
  }, [desk, element, scrollerRef, views]);

  return view === null || side === null ? null : { view, isAbove: side === 'above' };
};
