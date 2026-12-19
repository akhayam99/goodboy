import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import type { AppStore } from '../../../../store/store';
import { selectTaskModel } from '../../../../store/runtime/models/selectTaskModel';
import { ensureVoiceSpare } from '../../../../store/slices/voice/warm/ensureVoiceSpare';
import { voiceWarmPool } from '../../../../store/slices/voice/warm/voiceWarmPool';

type KeyParams = {
  readonly state: AppStore;
};

const modelKeyOf = ({ state }: KeyParams): string => {
  const model = selectTaskModel({ state, task: 'voice_coordinator' });
  return [model.providerId, model.model, model.effort ?? ''].join('|');
};

export const useVoiceSpare = (): void => {
  const modelKey = useAppStore((state) => modelKeyOf({ state }));
  useEffect(() => {
    ensureVoiceSpare({ state: useAppStore.getState() });
  }, [modelKey]);
  useEffect(() => () => voiceWarmPool.close(), []);
};
