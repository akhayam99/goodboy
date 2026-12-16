import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { CONFIRM_IDLE_MS } from '../../confirmIdleMs';

type Params = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly askedAt: number | null;
};

export const useConfirmExpiry = ({ planId, stepIndex, askedAt }: Params): void => {
  useEffect(() => {
    if (askedAt === null) {
      return undefined;
    }
    const delay = Math.max(0, askedAt + CONFIRM_IDLE_MS - Date.now());
    const timer = window.setTimeout(() => {
      void useAppStore.getState().expireConfirm({ planId, stepIndex });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [planId, stepIndex, askedAt]);
};
