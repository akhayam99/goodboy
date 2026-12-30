import type { AppStore } from '../../store/store';
import { NOTHING_CHANGED } from '../../store/slices/notifications/errorRecovery';
import { applyDictation } from './applyDictation';
import { cancelDictation } from '../../shared/dictation/cancelDictation';
import { DICTATION_CHANGED_ERROR } from './dictationChangedError';
import { DICTATION_CLOSED_ERROR } from './dictationClosedError';
import { dictationHoldPort } from '../../shared/dictation/dictationHoldPort';
import type { DictationHold } from '../../shared/dictation/dictationTypes';
import { isHoldOpen } from '../../shared/dictation/isHoldOpen';
import { restoreDictation } from '../../shared/dictation/restoreDictation';
import { dictationTextOf } from './dictationTextOf';
import { finishDictation } from './finishDictation';
import { holdOfTranscript } from './holdOfTranscript';
import type { VoiceTranscript } from './voiceTypes';
import { vocabularyOf } from './vocabularyOf';
import { mendingWordsOf } from './words/mendingWordsOf';

type Params = {
  readonly transcript: VoiceTranscript;
  readonly getState: () => AppStore;
};

type HoldParams = Params & {
  readonly hold: DictationHold;
};

type FailParams = Pick<HoldParams, 'getState' | 'hold'> & {
  readonly error: string;
};

type KnownWords = {
  readonly names: ReadonlyArray<string>;
  readonly words: ReadonlyMap<string, string>;
};

const showFailure = ({ getState, hold, error }: FailParams): void => {
  const state = getState();
  if (dictationHoldPort.current === null || dictationHoldPort.current === hold) {
    state.setVoiceMic({ mic: 'ready' });
  }
  void state.reportError({
    title: "Couldn't dictate",
    error,
    recovery: NOTHING_CHANGED,
    coalesceKey: 'voice-dictation',
  });
};

const giveUp = ({ hold, getState }: Pick<HoldParams, 'getState' | 'hold'>): void => {
  if (hold === dictationHoldPort.current) {
    cancelDictation({ getState });
    return;
  }
  dictationHoldPort.awaited = dictationHoldPort.awaited.filter((other) => other !== hold);
  restoreDictation({ hold });
};

const closeWritten = ({ hold, getState }: Pick<HoldParams, 'getState' | 'hold'>): void => {
  if (hold !== dictationHoldPort.current) {
    dictationHoldPort.awaited = dictationHoldPort.awaited.filter((other) => other !== hold);
    return;
  }
  dictationHoldPort.current = null;
  hold.release();
  hold.settle?.({ outcome: 'whole' });
  getState().voiceDictateEnd();
};

const knownWordsOf = ({ getState }: Pick<Params, 'getState'>): KnownWords => {
  const state = getState();
  const { voiceWords } = state;
  return {
    names: [...vocabularyOf({ state }), ...voiceWords.map(({ word }) => word)],
    words: mendingWordsOf({ words: voiceWords }),
  };
};

const hearPartial = ({ transcript, getState, hold }: HoldParams): void => {
  if (hold !== dictationHoldPort.current) {
    return;
  }
  const dictated = dictationTextOf({
    text: transcript.committed,
    hasTextBefore: hold.before.trim() !== '',
  });
  getState().voiceDictatePartial({
    captureId: transcript.captureId,
    said: dictated.text,
    pendingWords: transcript.pendingWords,
  });
  if (!hold.isComposing) {
    applyDictation({ hold, dictated, ...knownWordsOf({ getState }) });
  }
};

const hearFinal = ({ transcript, getState, hold }: HoldParams): void => {
  const dictated = dictationTextOf({
    text: transcript.committed,
    hasTextBefore: hold.before.trim() !== '',
  });
  const error = transcript.error ?? '';
  if (error !== '' || dictated.text === '') {
    const isAwaited = hold.settle !== null;
    giveUp({ hold, getState });
    if (error !== '' && !isAwaited) {
      showFailure({ getState, hold, error });
    }
    return;
  }
  const isWritten = applyDictation({ hold, dictated, ...knownWordsOf({ getState }) });
  if (!isWritten) {
    const reason = isHoldOpen({ hold }) ? DICTATION_CHANGED_ERROR : DICTATION_CLOSED_ERROR;
    giveUp({ hold, getState });
    showFailure({ getState, hold, error: reason });
    return;
  }
  finishDictation({
    hold,
    heard: transcript.committed,
    language: transcript.language,
    getState,
  });
  closeWritten({ hold, getState });
};

export const hearDictation = ({ transcript, getState }: Params): void => {
  const hold = holdOfTranscript({ captureId: transcript.captureId });
  if (hold === null) {
    return;
  }
  hold.captureId = transcript.captureId;
  if (!transcript.isFinal) {
    hearPartial({ transcript, getState, hold });
    return;
  }
  if (hold.isComposing && hold.element.isConnected) {
    hold.onComposed = () => hearDictation({ transcript, getState });
    return;
  }
  hearFinal({ transcript, getState, hold });
};
