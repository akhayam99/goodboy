import { useEffect } from 'react';
import { registerEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { isTypingOutsideCard } from '../../isTypingOutsideCard';
import { stopListening } from '../../listening/stopListening';
import { planHereOf } from '../../planHereOf';

const stop = (): void => stopListening({ getState: useAppStore.getState, note: null });

const isCardFirst = (): boolean =>
  planHereOf({ state: useAppStore.getState() })?.status === 'needs' &&
  !isTypingOutsideCard({ target: document.activeElement });

export const useListeningEscape = (): void => {
  const isOn = useAppStore((state) => state.voiceListening !== null);
  useEffect(() => {
    if (!isOn) {
      return;
    }
    return registerEscapeLayer(stop, false, isCardFirst);
  }, [isOn]);
};
