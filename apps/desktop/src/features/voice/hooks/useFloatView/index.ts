import { useMemo } from 'react';
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import { useAppStore } from '../../../../store';
import { floatViewOf, type FloatView } from '../../floatViewOf';
import { useVoiceTurnList } from '../useVoiceTurnList';

export const useFloatView = (): FloatView => {
  const floatId = useAppStore((state) => state.voiceFloatId);
  const isVoicePage = useAppStore((state) => state.appStudio?.kind === 'voice');
  const mic = useAppStore((state) => state.voiceMic);
  const heard = useAppStore((state) => state.voiceHeard);
  const dictation = useAppStore((state) => state.voiceDictation);
  const plan = useAppStore((state) => state.voicePlan);
  const history = useVoiceTurnList();
  return useMemo(
    () =>
      floatViewOf({
        floatId,
        isVoicePage,
        mic,
        heard,
        dictation,
        plan,
        history,
        commands: COMMAND_MAP,
      }),
    [floatId, isVoicePage, mic, heard, dictation, plan, history],
  );
};
