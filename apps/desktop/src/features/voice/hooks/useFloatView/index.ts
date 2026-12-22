import { useMemo } from 'react';
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import { useAppStore } from '../../../../store';
import { floatViewOf, type FloatView } from '../../floatViewOf';
import { openChoiceTurnIdOf } from '../../openChoiceTurnIdOf';
import { planHereOf } from '../../planHereOf';
import { useVoiceTurnList } from '../useVoiceTurnList';

export const useFloatView = (): FloatView => {
  const floatId = useAppStore((state) => state.voicePeekId);
  const isVoicePage = useAppStore((state) => state.appStudio?.kind === 'voice');
  const mic = useAppStore((state) => state.voiceMic);
  const heard = useAppStore((state) =>
    state.voicePlan !== null && planHereOf({ state }) === null ? null : state.voiceHeard,
  );
  const dictation = useAppStore((state) => state.voiceDictation);
  const plan = useAppStore((state) => planHereOf({ state }));
  const history = useVoiceTurnList();
  const openChoiceTurnId = useAppStore((state) => openChoiceTurnIdOf({ state }));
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
        openChoiceTurnId,
        commands: COMMAND_MAP,
      }),
    [floatId, isVoicePage, mic, heard, dictation, plan, history, openChoiceTurnId],
  );
};
