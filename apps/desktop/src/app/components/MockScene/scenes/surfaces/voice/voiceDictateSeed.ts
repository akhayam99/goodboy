import { useAppStore } from '../../../../../../store';
import { DICTATION_TARGETS } from '../../../../../../shared/dictation/dictationTargets';

export const installVoiceDictate = (): void => {
  useAppStore.setState({
    voiceMic: 'listening',
    voicePeekId: null,
    voiceHeard: null,
    voicePlan: null,
    voiceDictation: {
      fieldId: 'field-scene',
      name: DICTATION_TARGETS.askSession,
      captureId: 'capture-dictate',
      said: 'aggiungi un test per payments-api',
      pendingWords: 2,
    },
  });
};
