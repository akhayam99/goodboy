import { useMemo, useRef, type RefObject } from 'react';
import type { HeadFold, HeadFoldParams } from '@goodboy/ui';

type Params = {
  readonly headRef: RefObject<HTMLElement | null>;
};

const FOLDED_HEAD_PX = 40;

const FOLD_ATTRIBUTE = 'data-head-fold';

export const useHeadFold = ({ headRef }: Params): HeadFold => {
  const roomRef = useRef(0);
  return useMemo<HeadFold>(() => {
    const isFoldedNow = (): boolean => headRef.current?.getAttribute(FOLD_ATTRIBUTE) === 'folded';
    const openRoomOf = (): number =>
      Math.max(0, (headRef.current?.offsetHeight ?? 0) - FOLDED_HEAD_PX);
    const roomOf = (): number => (isFoldedNow() ? roomRef.current : openRoomOf());
    const setFolded = ({ isFolded }: HeadFoldParams) => {
      const head = headRef.current;
      if (head === null || isFolded === isFoldedNow()) {
        return;
      }
      if (isFolded) {
        roomRef.current = openRoomOf();
      }
      head.setAttribute(FOLD_ATTRIBUTE, isFolded ? 'folded' : 'open');
    };
    return { headRef, roomOf, setFolded };
  }, [headRef]);
};
