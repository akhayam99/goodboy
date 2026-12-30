import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';
import { closeVoiceSpare } from '../../../../store/slices/voice/warm/closeVoiceSpare';
import { ensureVoiceSpare } from '../../../../store/slices/voice/warm/ensureVoiceSpare';
import { loadOpenReads } from '../../privateReads/loadOpenReads';
import { warmSpeechEngine } from '../../warmSpeechEngine';

export const useVoiceSpare = (): void => {
  const isPaneOpen = useAppStore((state) => selectGridTool({ state, kind: 'assistant' }) !== null);
  useEffect(() => {
    if (isPaneOpen) {
      warmSpeechEngine();
      const state = useAppStore.getState();
      ensureVoiceSpare({
        state,
        sessionId: state.currentSessionId,
        workspaceId: state.currentWorkspaceId,
      });
    }
  }, [isPaneOpen]);
  useEffect(() => {
    void loadOpenReads({ loadSetting: useAppStore.getState().loadSetting });
    return () => closeVoiceSpare();
  }, []);
};
