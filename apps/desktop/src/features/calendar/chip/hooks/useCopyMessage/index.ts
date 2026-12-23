import { useCallback, useEffect, useState } from 'react';

const COPIED_SHOWN_MS = 2_000;

export type CopyState = 'idle' | 'copied' | 'done' | 'failed';

type CopyParams = {
  readonly text: string;
};

type Params = {
  readonly resetKey: string;
};

type Held = Readonly<{
  resetKey: string;
  state: CopyState;
}>;

type CopyMessage = {
  readonly state: CopyState;
  readonly copy: (params: CopyParams) => void;
};

export const useCopyMessage = ({ resetKey }: Params): CopyMessage => {
  const [held, setHeld] = useState<Held>({ resetKey, state: 'idle' });
  const state = held.resetKey === resetKey ? held.state : 'idle';

  useEffect(() => {
    if (state !== 'copied') {
      return;
    }
    const timer = setTimeout(() => setHeld({ resetKey, state: 'done' }), COPIED_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [state, resetKey]);

  const copy = useCallback(
    ({ text }: CopyParams): void => {
      navigator.clipboard
        .writeText(text)
        .then(() => setHeld({ resetKey, state: 'copied' }))
        .catch(() => setHeld({ resetKey, state: 'failed' }));
    },
    [resetKey],
  );

  return { state, copy };
};
