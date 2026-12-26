import { useEffect, type RefObject } from 'react';

type ChangeParams = {
  readonly isInView: boolean;
};

type Params = {
  readonly blockRef: RefObject<HTMLElement | null>;
  readonly endRef: RefObject<HTMLElement | null>;
  readonly hasText: boolean;
  readonly onChange: (params: ChangeParams) => void;
};

type ReadableParams = {
  readonly height: number;
  readonly shown: number;
  readonly windowHeight: number;
  readonly isEndShown: boolean;
};

const MOST = 0.6;

const isReadable = ({ height, shown, windowHeight, isEndShown }: ReadableParams): boolean =>
  height === 0 || shown / height >= MOST || (height > windowHeight && isEndShown);

export const useIsTextInView = ({ blockRef, endRef, hasText, onChange }: Params): void => {
  useEffect(() => {
    const block = blockRef.current;
    const end = endRef.current;
    if (!hasText || block === null || end === null) {
      onChange({ isInView: true });
      return () => onChange({ isInView: false });
    }
    const { top, bottom, height } = block.getBoundingClientRect();
    const windowHeight = window.innerHeight;
    const facts = {
      height,
      shown: Math.max(0, Math.min(bottom, windowHeight) - Math.max(top, 0)),
      windowHeight,
      isEndShown: bottom >= 0 && bottom <= windowHeight,
    };
    onChange({ isInView: isReadable(facts) });
    if (typeof IntersectionObserver === 'undefined') {
      return () => onChange({ isInView: false });
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === end) {
            facts.isEndShown = entry.isIntersecting;
            continue;
          }
          facts.height = entry.boundingClientRect.height;
          facts.shown = entry.intersectionRect.height;
          facts.windowHeight = entry.rootBounds?.height ?? window.innerHeight;
        }
        onChange({ isInView: isReadable(facts) });
      },
      { threshold: [0, 0.25, MOST, 0.75, 1] },
    );
    observer.observe(block);
    observer.observe(end);
    return () => {
      observer.disconnect();
      onChange({ isInView: false });
    };
  }, [blockRef, endRef, hasText, onChange]);
};
