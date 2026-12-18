import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { pillViewOf, type PillView } from '../../pillViewOf';

export const usePillView = (): PillView | null => {
  const floatId = useAppStore((state) => state.voiceFloatId);
  const isVoicePage = useAppStore((state) => state.appStudio?.kind === 'voice');
  const mic = useAppStore((state) => state.voiceMic);
  const heard = useAppStore((state) => state.voiceHeard);
  const dictation = useAppStore((state) => state.voiceDictation);
  return useMemo(
    () => pillViewOf({ floatId, isVoicePage, mic, heard, dictation }),
    [floatId, isVoicePage, mic, heard, dictation],
  );
};
