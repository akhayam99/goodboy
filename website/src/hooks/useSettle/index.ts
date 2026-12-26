import { useLayoutEffect, useRef } from 'react';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const DURATION_MS = 620;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

type Params = {
  readonly changedBy: string;
};

export const useSettle = <T extends HTMLElement>({ changedBy }: Params) => {
  const ref = useRef<T | null>(null);
  const topRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (node === null) {
      return;
    }
    const top = node.offsetTop;
    const moved = topRef.current === null ? 0 : topRef.current - top;
    topRef.current = top;
    if (moved === 0 || window.matchMedia(REDUCED_QUERY).matches) {
      return;
    }
    node.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], {
      duration: DURATION_MS,
      easing: EASING,
    });
  }, [changedBy]);

  return ref;
};
