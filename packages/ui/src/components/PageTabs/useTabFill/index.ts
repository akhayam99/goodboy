import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { prefersReducedMotion } from '../../../prefersReducedMotion';

export type TabFill = {
  readonly left: number;
  readonly width: number;
};

type Params = {
  readonly tablistRef: RefObject<HTMLDivElement | null>;
  readonly viewportRef: RefObject<HTMLDivElement | null>;
  readonly selectedValue: string | null;
  readonly signature: string;
};

type Result = {
  readonly fill: TabFill | null;
  readonly isAnimated: boolean;
  readonly truncatedValues: ReadonlyArray<string>;
};

type SameFillParams = {
  readonly a: TabFill | null;
  readonly b: TabFill | null;
};

const sameFill = ({ a, b }: SameFillParams): boolean =>
  a === b || (a !== null && b !== null && a.left === b.left && a.width === b.width);

export const useTabFill = ({
  tablistRef,
  viewportRef,
  selectedValue,
  signature,
}: Params): Result => {
  const [fill, setFill] = useState<TabFill | null>(null);
  const [hasPainted, setHasPainted] = useState(false);
  const [truncatedValues, setTruncatedValues] = useState<ReadonlyArray<string>>([]);

  const measure = useCallback(() => {
    const list = tablistRef.current;
    if (list === null) {
      return;
    }
    const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));
    const selected = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');
    const next: TabFill | null =
      selected === undefined ? null : { left: selected.offsetLeft, width: selected.offsetWidth };
    setFill((previous) => (sameFill({ a: previous, b: next }) ? previous : next));
    const cut = tabs
      .filter((tab) => {
        const label = tab.querySelector<HTMLElement>('[data-tab-label]');
        return label !== null && label.scrollWidth > label.clientWidth;
      })
      .map((tab) => tab.getAttribute('data-tab-value') ?? '');
    setTruncatedValues((previous) => (previous.join('\n') === cut.join('\n') ? previous : cut));
  }, [tablistRef]);

  useLayoutEffect(() => {
    measure();
    const list = tablistRef.current;
    const viewport = viewportRef.current;
    const selected = list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (viewport == null || selected == null) {
      return;
    }
    const left = selected.offsetLeft;
    const right = left + selected.offsetWidth;
    if (left < viewport.scrollLeft) {
      viewport.scrollLeft = left;
      return;
    }
    if (right > viewport.scrollLeft + viewport.clientWidth) {
      viewport.scrollLeft = right - viewport.clientWidth;
    }
  }, [measure, selectedValue, signature, tablistRef, viewportRef]);

  useEffect(() => {
    const list = tablistRef.current;
    if (list === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => measure());
    observer.observe(list);
    list.querySelectorAll('[role="tab"]').forEach((tab) => observer.observe(tab));
    return () => observer.disconnect();
  }, [measure, signature, tablistRef]);

  useEffect(() => {
    if (fill !== null) {
      setHasPainted(true);
    }
  }, [fill]);

  return { fill, isAnimated: hasPainted && !prefersReducedMotion(), truncatedValues };
};
