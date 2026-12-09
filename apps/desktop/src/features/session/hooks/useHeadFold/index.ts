import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  DURATION_BASE_MS,
  DURATION_QUICK_MS,
  canAnimate,
  type HeadFold,
  type HeadFoldParams,
} from '@goodboy/ui';

type Params = {
  readonly headRef: RefObject<HTMLElement | null>;
};

type MoveParams = {
  readonly head: HTMLElement;
  readonly from: number;
  readonly to: number;
  readonly isFolded: boolean;
};

type EaseParams = {
  readonly head: HTMLElement;
  readonly isFolded: boolean;
};

const FOLDED_HEAD_PX = 48;

const FOLD_ATTRIBUTE = 'data-head-fold';

const easeOf = ({ head, isFolded }: EaseParams): string => {
  const token = isFolded ? '--ease-exit' : '--ease-enter';
  const value = getComputedStyle(head).getPropertyValue(token).trim();
  return value === '' ? 'ease-out' : value;
};

const moveOf = ({ head, from, to, isFolded }: MoveParams): Animation | null => {
  if (from === to || typeof head.animate !== 'function' || !canAnimate({ element: head })) {
    return null;
  }
  return head.animate(
    [
      { height: `${from}px`, overflow: 'clip' },
      { height: `${to}px`, overflow: 'clip' },
    ],
    {
      duration: isFolded ? DURATION_QUICK_MS : DURATION_BASE_MS,
      easing: easeOf({ head, isFolded }),
    },
  );
};

export const useHeadFold = ({ headRef }: Params): HeadFold => {
  const roomRef = useRef(0);
  const openHeightRef = useRef(0);
  const moveRef = useRef<Animation | null>(null);
  useEffect(
    () => () => {
      moveRef.current?.cancel();
      moveRef.current = null;
    },
    [],
  );
  return useMemo<HeadFold>(() => {
    const isFoldedNow = (): boolean => headRef.current?.getAttribute(FOLD_ATTRIBUTE) === 'folded';
    const openHeightOf = (): number =>
      moveRef.current === null ? (headRef.current?.offsetHeight ?? 0) : openHeightRef.current;
    const openRoomOf = (): number => Math.max(0, openHeightOf() - FOLDED_HEAD_PX);
    const roomOf = (): number => (isFoldedNow() ? roomRef.current : openRoomOf());
    const setFolded = ({ isFolded }: HeadFoldParams) => {
      const head = headRef.current;
      if (head === null || isFolded === isFoldedNow()) {
        return;
      }
      const from = head.offsetHeight;
      const openHeight = openHeightOf();
      moveRef.current?.cancel();
      moveRef.current = null;
      if (isFolded) {
        roomRef.current = Math.max(0, openHeight - FOLDED_HEAD_PX);
      }
      head.setAttribute(FOLD_ATTRIBUTE, isFolded ? 'folded' : 'open');
      const to = head.offsetHeight;
      openHeightRef.current = isFolded ? openHeight : to;
      const move = moveOf({ head, from, to, isFolded });
      if (move === null) {
        return;
      }
      moveRef.current = move;
      move.onfinish = () => {
        if (moveRef.current === move) {
          moveRef.current = null;
        }
      };
    };
    return { headRef, roomOf, setFolded };
  }, [headRef]);
};
