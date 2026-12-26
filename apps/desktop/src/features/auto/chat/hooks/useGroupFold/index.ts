import { useEffect, useRef, useState, type RefObject } from 'react';

type Params = {
  readonly isFoldable: boolean;
  readonly isOpenAtStart: boolean;
};

export type GroupFold = Readonly<{
  groupRef: RefObject<HTMLElement | null>;
  look: 'whole' | 'folded' | 'opened';
  toggle: () => void;
}>;

const SCROLL_REST_MS = 180;
const ABOVE_PX = 4;

export const useGroupFold = ({ isFoldable, isOpenAtStart }: Params): GroupFold => {
  const groupRef = useRef<HTMLElement | null>(null);
  const [look, setLook] = useState<GroupFold['look']>(
    isFoldable && !isOpenAtStart ? 'folded' : 'whole',
  );
  if (!isFoldable && look !== 'whole') {
    setLook('whole');
  }
  const isWatching = isFoldable && look === 'whole';

  useEffect(() => {
    const group = groupRef.current;
    const viewport = group?.closest('[data-scroll-viewport]') ?? null;
    if (!isWatching || group === null || viewport === null) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const foldAbove = (): void => {
      timer = null;
      const box = group.getBoundingClientRect();
      const isAbove = box.bottom <= viewport.getBoundingClientRect().top - ABOVE_PX;
      if (box.height > 0 && isAbove && !group.contains(document.activeElement)) {
        setLook('folded');
      }
    };
    const wait = (): void => {
      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(foldAbove, SCROLL_REST_MS);
    };
    wait();
    viewport.addEventListener('scroll', wait, { passive: true });
    return () => {
      viewport.removeEventListener('scroll', wait);
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [isWatching]);

  return {
    groupRef,
    look: isFoldable ? look : 'whole',
    toggle: () => setLook((was) => (was === 'opened' ? 'folded' : 'opened')),
  };
};
