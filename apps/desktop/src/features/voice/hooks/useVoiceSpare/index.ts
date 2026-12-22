import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';
import { ensureVoiceSpare } from '../../../../store/slices/voice/warm/ensureVoiceSpare';
import { voiceWarmPool } from '../../../../store/slices/voice/warm/voiceWarmPool';

export const useVoiceSpare = (): void => {
  const isPaneOpen = useAppStore((state) => selectGridTool({ state, kind: 'assistant' }) !== null);
  const isVoicePage = useAppStore((state) => state.appStudio?.kind === 'voice');
  const isIntent = isPaneOpen || isVoicePage;
  useEffect(() => {
    if (isIntent) {
      ensureVoiceSpare({ state: useAppStore.getState() });
    }
  }, [isIntent]);
  useEffect(() => () => voiceWarmPool.close(), []);
};
