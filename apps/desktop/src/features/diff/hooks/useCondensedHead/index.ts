import { useContext, useEffect, type RefObject } from 'react';
import { CondensedHeadContext } from '../../../session/condensedHeadContext';

const CONDENSE_FROM_PX = 40;
const EXPAND_UNDER_PX = 4;
const MIN_TRAVEL_PX = 480;

type Params = {
  readonly viewportRef: RefObject<HTMLElement | null>;
  readonly isOn: boolean;
};

export const useCondensedHead = ({ viewportRef, isOn }: Params): void => {
  const setIsCondensed = useContext(CondensedHeadContext)?.setIsCondensed ?? null;
  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null || setIsCondensed === null || !isOn) {
      return;
    }
    const read = () => {
      const { scrollTop, scrollHeight, clientHeight } = viewport;
      if (scrollTop < EXPAND_UNDER_PX) {
        setIsCondensed(false);
        return;
      }
      if (scrollTop > CONDENSE_FROM_PX && scrollHeight - clientHeight > MIN_TRAVEL_PX) {
        setIsCondensed(true);
      }
    };
    viewport.addEventListener('scroll', read, { passive: true });
    return () => {
      viewport.removeEventListener('scroll', read);
      setIsCondensed(false);
    };
  }, [isOn, setIsCondensed, viewportRef]);
};
