import { useLayoutEffect, useState, type RefObject } from 'react';

type Params = {
  readonly bodyRef: RefObject<HTMLElement | null>;
  readonly text: string;
  readonly isExpanded: boolean;
};

export const useIsOverflowing = ({ bodyRef, text, isExpanded }: Params): boolean => {
  const [isOverflowing, setIsOverflowing] = useState(false);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (body === null || isExpanded) {
      return;
    }
    const measure = () => setIsOverflowing(body.scrollHeight > body.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [bodyRef, isExpanded, text]);

  return isOverflowing;
};
