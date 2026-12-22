import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { PaneRect } from '../../pane/paneTree';
import type { LayoutFrame } from '../LayoutFrame';
import { layoutBoxesOf } from '../layoutBoxesOf';
import { playLayoutMotion } from '../playLayoutMotion';

type FramesParams = {
  readonly root: HTMLElement;
};

type Params = {
  readonly signature: string;
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly framesOf: (params: FramesParams) => ReadonlyArray<LayoutFrame>;
};

type Memory = {
  readonly signature: string;
  readonly before: ReadonlyMap<string, PaneRect> | null;
};

export const useLayoutMotion = ({ signature, rootRef, framesOf }: Params): void => {
  const memory = useRef<Memory>({ signature, before: null });
  if (memory.current.signature !== signature) {
    const root = rootRef.current;
    memory.current = {
      signature,
      before: root === null ? null : layoutBoxesOf({ frames: framesOf({ root }) }),
    };
  }
  useLayoutEffect(() => {
    const { before } = memory.current;
    const root = rootRef.current;
    memory.current = { signature, before: null };
    if (before === null || root === null) {
      return;
    }
    playLayoutMotion({ frames: framesOf({ root }), before });
  }, [signature, rootRef, framesOf]);
};
