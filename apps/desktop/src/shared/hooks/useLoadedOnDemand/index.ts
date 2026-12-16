import { useEffect, useState } from 'react';

type ErrorParams = {
  readonly error: unknown;
};

type Params<TLoaded> = {
  readonly load: () => Promise<TLoaded>;
  readonly peek: () => TLoaded | null;
  readonly shouldLoad: boolean;
  readonly onError: (params: ErrorParams) => void;
};

type LoadedOnDemand<TLoaded> = {
  readonly loaded: TLoaded | null;
  readonly hasFailed: boolean;
};

export const useLoadedOnDemand = <TLoaded>({
  load,
  peek,
  shouldLoad,
  onError,
}: Params<TLoaded>): LoadedOnDemand<TLoaded> => {
  const [loaded, setLoaded] = useState<TLoaded | null>(peek);
  const [hasFailed, setHasFailed] = useState(false);
  if (!shouldLoad && hasFailed) {
    setHasFailed(false);
  }
  useEffect(() => {
    if (!shouldLoad || loaded !== null || hasFailed) {
      return;
    }
    let isGone = false;
    load().then(
      (value) => {
        if (isGone) {
          return;
        }
        setLoaded(value);
      },
      (error: unknown) => {
        if (isGone) {
          return;
        }
        setHasFailed(true);
        onError({ error });
      },
    );
    return () => {
      isGone = true;
    };
  }, [shouldLoad, loaded, hasFailed, load, onError]);
  return { loaded: loaded ?? peek(), hasFailed };
};
