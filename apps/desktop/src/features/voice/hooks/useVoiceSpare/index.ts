import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';
import { ensureVoiceSpare } from '../../../../store/slices/voice/warm/ensureVoiceSpare';
import { warmSpeechEngine } from '../../warmSpeechEngine';
import { voiceWarmPool } from '../../../../store/slices/voice/warm/voiceWarmPool';

export const useVoiceSpare = (): void => {
  const isPaneOpen = useAppStore((state) => selectGridTool({ state, kind: 'assistant' }) !== null);
  const isVoicePage = useAppStore((state) => state.appStudio?.kind === 'voice');
  const isIntent = isPaneOpen || isVoicePage;
  useEffect(() => {
    if (isIntent) {
      warmSpeechEngine();
      const state = useAppStore.getState();
      ensureVoiceSpare({
        state,
        sessionId: state.currentSessionId,
        workspaceId: state.currentWorkspaceId,
      });
    }
  }, [isIntent]);
  useEffect(() => () => voiceWarmPool.close(), []);
};
