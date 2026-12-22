import { useAppStore } from '../../../../store';

const VOICED_LEVEL = 0.12;

export const useIsVoiced = (): boolean =>
  useAppStore(
    (state) =>
      (state.voiceMic === 'listening' || state.voiceListening?.state === 'listening') &&
      state.voiceLevel > VOICED_LEVEL,
  );
