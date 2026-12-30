import { formatError } from '@goodboy/ui';
import type { VoicePorts } from '../commands/voicePorts';
import type { AppStore } from '../../store/store';
import { hearDictation } from './hearDictation';
import { holdOfTranscript } from './holdOfTranscript';
import { hearPhrase } from './listening/hearPhrase';
import { isBegunBeforeAsk } from './listening/isBegunBeforeAsk';
import { snapNamesOf } from './snapNamesOf';
import { snapTargetsOf } from './snapTargetsOf';
import type { VoiceTranscript } from './voiceTypes';
import { mendingWordsOf } from './words/mendingWordsOf';
import { usedWordsOf } from './words/usedWordsOf';

type Params = {
  readonly transcript: VoiceTranscript;
  readonly getState: () => AppStore;
  readonly loadPorts: () => Promise<VoicePorts>;
};

const portsOrNull = ({ loadPorts }: Pick<Params, 'loadPorts'>): Promise<VoicePorts | null> =>
  loadPorts().catch((error: unknown) => {
    console.warn(`voice engine load failed: ${formatError(error)}`);
    return null;
  });

const isHeardFinal = ({ transcript }: Pick<Params, 'transcript'>): boolean =>
  transcript.isFinal && (transcript.error ?? '') === '' && transcript.committed.trim() !== '';

export const hearTranscript = async ({
  transcript,
  getState,
  loadPorts,
}: Params): Promise<void> => {
  const state = getState();
  if (isHeardFinal({ transcript })) {
    void state.noteVoiceLanguage({
      language: transcript.language,
      settled: transcript.settled ?? null,
    });
    void state.noteVoiceWordsUsed({
      words: usedWordsOf({ text: transcript.committed, words: state.voiceWords }),
    });
  }
  if (transcript.phrase !== undefined) {
    hearPhrase({ transcript, phrase: transcript.phrase, getState, loadPorts });
    return;
  }
  const isDictated = holdOfTranscript({ captureId: transcript.captureId }) !== null;
  if (state.voiceDictation !== null || isDictated) {
    hearDictation({ transcript, getState });
    return;
  }
  const heard = state.voiceHeard;
  if (heard === null || heard.verdict !== 'listening') {
    return;
  }
  if (heard.captureId !== null && heard.captureId !== transcript.captureId) {
    return;
  }
  if (transcript.isFinal && heard.captureId === null && state.voiceMic === 'listening') {
    return;
  }
  if (!transcript.isFinal) {
    state.voiceHearPartial({
      captureId: transcript.captureId,
      committed: transcript.committed,
      pendingWords: transcript.pendingWords,
      language: transcript.language,
    });
    return;
  }
  if (transcript.error !== undefined && transcript.error !== '') {
    state.voiceHearFailed({ error: transcript.error });
    return;
  }
  if (transcript.committed.trim() === '') {
    state.voiceHearFailed({ error: null });
    return;
  }
  const language = transcript.language === '' ? null : transcript.language;
  const text = snapNamesOf({
    text: transcript.committed,
    names: snapTargetsOf({ state }),
    words: mendingWordsOf({ words: state.voiceWords }),
  });
  const ports = await portsOrNull({ loadPorts });
  if (getState().voiceHeard?.id !== heard.id) {
    return;
  }
  if (ports === null) {
    getState().voiceMarkUnloaded({ heardId: heard.id, said: text.trim(), language });
    return;
  }
  await getState().submitUtterance({
    text,
    language,
    source: 'voice',
    isOverReply: transcript.isOverReply === true,
    isLate:
      heard.startedAtMs !== undefined &&
      isBegunBeforeAsk({ state: getState(), startedAtMs: heard.startedAtMs }),
    ports,
  });
};
