import { useCallback, useRef } from 'react';

type Params = {
  readonly onActivePathChange: ((path: string) => void) | undefined;
};

export const useActivePathNotice = ({ onActivePathChange }: Params) => {
  const activePathRef = useRef<string | null>(null);
  const onChangeRef = useRef(onActivePathChange);
  onChangeRef.current = onActivePathChange;
  return useCallback((path: string) => {
    if (activePathRef.current === path) {
      return;
    }
    activePathRef.current = path;
    onChangeRef.current?.(path);
  }, []);
};
