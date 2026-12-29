import { useEffect } from 'react';
import { usePoll } from '../../../shared/lib/usePoll';
import { useAppStore } from '../../../store';
import { isLimitClockOn } from '../../../store/slices/limitStops/isLimitClockOn';

const CHECK_EVERY_MS = 30_000;

export const useLimitContinueClock = (): void => {
  const startDueLimitStops = useAppStore((state) => state.startDueLimitStops);
  const isOn = useAppStore((state) => isLimitClockOn({ state }));
  const hasSignIns = useAppStore((state) => state.authResults !== null);
  const check = (): void => {
    void startDueLimitStops();
  };
  usePoll({
    run: check,
    everyMs: CHECK_EVERY_MS,
    isEnabled: isOn,
    gate: 'always',
    isImmediate: false,
  });
  useEffect(() => {
    if (hasSignIns) {
      void startDueLimitStops();
    }
  }, [hasSignIns, startDueLimitStops]);
  useEffect(() => {
    if (!isOn) {
      return undefined;
    }
    const onFocus = (): void => {
      void startDueLimitStops();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isOn, startDueLimitStops]);
};
