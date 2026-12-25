import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { pillViewOf, type PillView } from '../../pillViewOf';
import { useIsPaneOpen } from '../useIsPaneOpen';

type Params = {
  readonly isCardShown: boolean;
};

export const usePillView = ({ isCardShown }: Params): PillView => {
  const isPaneOpen = useIsPaneOpen();
  const mic = useAppStore((state) => state.voiceMic);
  const heard = useAppStore((state) => state.voiceHeard);
  const dictation = useAppStore((state) => state.voiceDictation);
  return useMemo(
    () => pillViewOf({ isPaneOpen, isCardShown, mic, heard, dictation }),
    [isPaneOpen, isCardShown, mic, heard, dictation],
  );
};
