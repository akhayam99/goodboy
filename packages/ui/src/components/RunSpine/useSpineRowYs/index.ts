import { useLayoutEffect, useState, type RefObject } from 'react';

type Params = {
  readonly listRef: RefObject<HTMLElement | null>;
  readonly ids: ReadonlyArray<string>;
  readonly layoutKey: string;
};

export type SpineYs = {
  readonly ys: ReadonlyMap<string, number>;
  readonly height: number;
};

const EMPTY: SpineYs = { ys: new Map(), height: 0 };

type SameParams = {
  readonly a: SpineYs;
  readonly b: SpineYs;
};

const isSameYs = ({ a, b }: SameParams): boolean => {
  if (a.height !== b.height || a.ys.size !== b.ys.size) {
    return false;
  }
  return [...a.ys].every(([id, y]) => b.ys.get(id) === y);
};

export const useSpineRowYs = ({ listRef, ids, layoutKey }: Params): SpineYs => {
  const [measured, setMeasured] = useState<SpineYs>(EMPTY);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list === null) {
      return undefined;
    }
    const measure = () => {
      const top = list.getBoundingClientRect().top;
      const ys = new Map<string, number>();
      const heads = Array.from(list.querySelectorAll<HTMLElement>('[data-spine-head]'));
      heads.forEach((head) => {
        const id = head.dataset.spineHead;
        if (id === undefined || !ids.includes(id)) {
          return;
        }
        const box = head.getBoundingClientRect();
        ys.set(id, box.top - top + box.height / 2);
      });
      const next = { ys, height: list.scrollHeight };
      setMeasured((prev) => (isSameYs({ a: prev, b: next }) ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [listRef, ids, layoutKey]);
  return measured;
};
