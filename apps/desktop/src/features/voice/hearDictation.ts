import type { AppStore } from '../../store/store';
import { applyDictation } from './applyDictation';
import { cancelDictation } from './cancelDictation';
import { dictationHoldPort } from './dictationHoldPort';
import { dictationSplitOf } from './dictationSplitOf';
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
  state.voiceListen({ captureId: null, isFloating: true });
  state.voiceHearFailed({ error });
  state.setVoiceMic({ mic: 'ready' });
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
  const text = dictationTextOf({ text: transcript.text });
  if (!transcript.isFinal) {
    const { stable, tail } = dictationSplitOf({ text });
    getState().voiceDictatePartial({
      captureId: transcript.captureId,
      said: stable,
      partial: tail,
    });
    applyDictation({ hold, text: stable });
    return;
  }
  const error = transcript.error ?? '';
  if (error !== '' || text === '') {
    cancelDictation({ getState });
    if (error !== '') {
      showFailure({ getState, error });
    }
    return;
  }
  applyDictation({ hold, text });
  dictationHoldPort.current = null;
  getState().voiceDictateEnd();
};
