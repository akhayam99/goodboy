import { useLayoutEffect } from 'react';
import { toolHold } from '../../../shared/shellFocus/toolHold';
import { useAppStore } from '../../../store';

export const useToolHold = (): void =>
  useLayoutEffect(
    () => useAppStore.subscribe((state, before) => toolHold.note({ state, before })),
    [],
  );
