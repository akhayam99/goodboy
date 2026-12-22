import { useEffect } from 'react';
import { registerEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { stopListening } from '../../listening/stopListening';

const stop = (): void => stopListening({ getState: useAppStore.getState, note: null });

export const useListeningEscape = (): void => {
  const isOn = useAppStore((state) => state.voiceListening !== null);
  useEffect(() => {
    if (!isOn) {
      return;
    }
    return registerEscapeLayer(stop);
  }, [isOn]);
};
