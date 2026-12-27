import type { AppStore } from '../../store/store';
import { NOTHING_CHANGED } from '../../store/slices/notifications/errorRecovery';
import { applyDictation } from './applyDictation';
import { cancelDictation } from '../../shared/dictation/cancelDictation';
import { DICTATION_CLOSED_ERROR } from './dictationClosedError';
import { dictationFields } from '../../shared/dictation/dictationFields';
import { dictationHoldPort } from '../../shared/dictation/dictationHoldPort';
import { dictationTextOf } from './dictationTextOf';
import type { VoiceTranscript } from './voiceTypes';

type Params = {
  readonly transcript: VoiceTranscript;
  readonly getState: () => AppStore;
};

type FailParams = Pick<Params, 'getState'> & {
  readonly error: string;
};

const showFailure = ({ getState, error }: FailParams): void => {
  const state = getState();
  state.setVoiceMic({ mic: 'ready' });
  void state.reportError({
    title: "Couldn't dictate",
    error,
    recovery: NOTHING_CHANGED,
    coalesceKey: 'voice-dictation',
  });
};

export const hearDictation = ({ transcript, getState }: Params): void => {
  const dictation = getState().voiceDictation;
  const hold = dictationHoldPort.current;
  if (dictation === null) {
    return;
  }
  if (dictation.captureId !== null && dictation.captureId !== transcript.captureId) {
    return;
  }
  if (hold === null || hold.fieldId !== dictation.fieldId) {
    cancelDictation({ getState });
    return;
  }
  if (!transcript.isFinal) {
    const committed = dictationTextOf({ text: transcript.committed });
    getState().voiceDictatePartial({
      captureId: transcript.captureId,
      said: committed,
      pendingWords: transcript.pendingWords,
    });
    applyDictation({ hold, text: committed });
    return;
  }
  const text = dictationTextOf({ text: transcript.committed });
  const error = transcript.error ?? '';
  if (error !== '' || text === '') {
    const isAwaited = hold.settle !== null;
    cancelDictation({ getState });
    if (error !== '' && !isAwaited) {
      showFailure({ getState, error });
    }
    return;
  }
  if (!dictationFields.has(hold.fieldId)) {
    cancelDictation({ getState });
    showFailure({ getState, error: DICTATION_CLOSED_ERROR });
    return;
  }
  applyDictation({ hold, text });
  dictationHoldPort.current = null;
  hold.settle?.({ outcome: 'whole' });
  getState().voiceDictateEnd();
};
