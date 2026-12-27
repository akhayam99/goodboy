import { useCallback, useEffect, useState, type RefObject } from 'react';
import { appScrollIntoView } from '@goodboy/ui';
import type { RunFoldsApi } from '../useRunFolds';

type Params = {
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly items: ReadonlyArray<unknown>;
  readonly folds: RunFoldsApi;
};

type JumpParams = {
  readonly key: string;
};

type HeadJump = Readonly<{
  hitKey: string | null;
  jumpTo: (params: JumpParams) => void;
}>;

const HIT_MS = 2_000;

export const useHeadJump = ({ rootRef, items, folds }: Params): HeadJump => {
  const [wantedKey, setWantedKey] = useState<string | null>(null);
  const [hitKey, setHitKey] = useState<string | null>(null);
  useEffect(() => {
    if (wantedKey === null) {
      return;
    }
    const head = rootRef.current?.querySelector<HTMLElement>(`[data-run-head="${wantedKey}"]`);
    if (head === null || head === undefined) {
      return;
    }
    appScrollIntoView({ element: head, block: 'center' });
    head.focus({ preventScroll: true });
    setHitKey(wantedKey);
    setWantedKey(null);
  }, [folds, items, rootRef, wantedKey]);
  useEffect(() => {
    if (hitKey === null) {
      return;
    }
    const timer = window.setTimeout(() => setHitKey(null), HIT_MS);
    return () => window.clearTimeout(timer);
  }, [hitKey]);
  const jumpTo = useCallback(({ key }: JumpParams) => setWantedKey(key), []);
  return { hitKey, jumpTo };
};
