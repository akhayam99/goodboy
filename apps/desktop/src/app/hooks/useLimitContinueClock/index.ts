import { useEffect } from 'react';
import { usePoll } from '../../../shared/lib/usePoll';
import { useAppStore } from '../../../store';

const CHECK_EVERY_MS = 30_000;

export const useLimitContinueClock = (): void => {
  const startDueLimitStops = useAppStore((state) => state.startDueLimitStops);
  const check = (): void => {
    void startDueLimitStops();
  };
  usePoll({ run: check, everyMs: CHECK_EVERY_MS, gate: 'always', isImmediate: false });
  useEffect(() => {
    const onFocus = (): void => {
      void startDueLimitStops();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [startDueLimitStops]);
};
