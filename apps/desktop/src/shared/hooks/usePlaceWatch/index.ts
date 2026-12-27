import { useEffect, useRef, type RefObject } from 'react';
import { createPlaceWatch, type PlaceWatch } from '../../lib/createPlaceWatch';

type Params = {
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly rootKey: string | null;
};

export const usePlaceWatch = ({ rootRef, rootKey }: Params): RefObject<PlaceWatch | null> => {
  const watchRef = useRef<PlaceWatch | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (root === null) {
      return;
    }
    const watch = createPlaceWatch({ root });
    watchRef.current = watch;
    return () => {
      watch.dispose();
      watchRef.current = null;
    };
  }, [rootKey, rootRef]);
  return watchRef;
};
