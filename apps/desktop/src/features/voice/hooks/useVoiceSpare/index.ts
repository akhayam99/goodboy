import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import type { AppStore } from '../../../../store/store';
import { voiceModelOf } from '../../../../store/slices/voice/voiceModelOf';
import { ensureVoiceSpare } from '../../../../store/slices/voice/warm/ensureVoiceSpare';
import { voiceWarmPool } from '../../../../store/slices/voice/warm/voiceWarmPool';

type KeyParams = {
  readonly state: AppStore;
};

const spareModelKeyOf = ({ state }: KeyParams): string => {
  const model = voiceModelOf({
    state,
    sessionId: state.currentSessionId,
    workspaceId: state.currentWorkspaceId,
  });
  return [model.providerId, model.model, model.effort ?? ''].join('|');
};

export const useVoiceSpare = (): void => {
  const modelKey = useAppStore((state) => spareModelKeyOf({ state }));
  useEffect(() => {
    ensureVoiceSpare({ state: useAppStore.getState() });
  }, [modelKey]);
  useEffect(() => () => voiceWarmPool.close(), []);
};
