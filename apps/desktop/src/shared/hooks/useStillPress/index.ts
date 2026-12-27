import { useEffect, type RefObject } from 'react';
import { usePlaceWatch } from '../usePlaceWatch';

type Params = {
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly rootKey: string | null;
};

export const useStillPress = ({ rootRef, rootKey }: Params): void => {
  const watchRef = usePlaceWatch({ rootRef, rootKey });
  useEffect(() => {
    const root = rootRef.current;
    if (root === null) {
      return;
    }
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    let isRefused = false;
    root.addEventListener(
      'pointerdown',
      (press) => {
        isRefused = watchRef.current?.isStill({ press }) === false;
      },
      options,
    );
    root.addEventListener(
      'click',
      (event) => {
        const wasRefused = isRefused && event.detail > 0;
        isRefused = false;
        if (!wasRefused) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        watchRef.current?.refuse();
      },
      options,
    );
    return () => listeners.abort();
  }, [rootKey, rootRef, watchRef]);
};
