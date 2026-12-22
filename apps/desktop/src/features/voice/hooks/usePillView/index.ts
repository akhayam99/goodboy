import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { pillViewOf, type PillView } from '../../pillViewOf';
import { useIsPaneOpen } from '../useIsPaneOpen';

export const usePillView = (): PillView => {
  const isPaneOpen = useIsPaneOpen();
  const mic = useAppStore((state) => state.voiceMic);
  const heard = useAppStore((state) => state.voiceHeard);
  const dictation = useAppStore((state) => state.voiceDictation);
  return useMemo(
    () => pillViewOf({ isPaneOpen, mic, heard, dictation }),
    [isPaneOpen, mic, heard, dictation],
  );
};
