import { useCallback, useEffect, useRef, useState } from 'react';

type PressParams = {
  readonly key: string;
  readonly task: () => Promise<unknown>;
};

export type Pressed = {
  readonly pressedKey: string | null;
  readonly press: (params: PressParams) => Promise<void>;
};

export const usePressed = (): Pressed => {
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const isMounted = useRef(true);
  const isPressing = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const press = useCallback(async ({ key, task }: PressParams): Promise<void> => {
    if (isPressing.current) {
      return;
    }
    isPressing.current = true;
    setPressedKey(key);
    try {
      await task();
    } finally {
      isPressing.current = false;
      if (isMounted.current) {
        setPressedKey(null);
      }
    }
  }, []);

  return { pressedKey, press };
};
