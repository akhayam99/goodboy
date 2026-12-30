import type { VoicePorts } from '../../commands/voicePorts';
import type { AppStore } from '../../../store/store';
import { snapNamesOf } from '../snapNamesOf';
import { snapTargetsOf } from '../snapTargetsOf';
import type { VoicePhrase, VoiceTranscript } from '../voiceTypes';
import { voiceWorkspaceOf } from '../voiceWorkspaceOf';
import { mendingWordsOf } from '../words/mendingWordsOf';
import { isVoiceWorking } from './isVoiceWorking';
import { LISTEN_NOTES } from './listenNotes';
import { pumpSpoken } from './pumpSpoken';

type Params = {
  readonly transcript: VoiceTranscript;
  readonly phrase: VoicePhrase;
  readonly getState: () => AppStore;
  readonly loadPorts: () => Promise<VoicePorts>;
};

export const hearPhrase = ({ transcript, phrase, getState, loadPorts }: Params): void => {
  const state = getState();
  const live = state.voiceListening;
  if (live === null || live.listenId !== transcript.captureId) {
    return;
  }
  const hasError = transcript.error !== undefined && transcript.error !== '';
  if (transcript.isFinal && (hasError || transcript.committed.trim() === '')) {
    state.voiceSpokenDrop({ id: phrase.id });
    if (hasError) {
      state.voiceListenTell({ note: { text: LISTEN_NOTES.unheard, isFault: false } });
      console.warn(`voice phrase transcription failed: ${transcript.error}`);
    }
    return;
  }
  const heard = state.voiceHeard;
  state.voiceSpokenHear({
    spoken: {
      id: phrase.id,
      said: transcript.isFinal
        ? snapNamesOf({
            text: transcript.committed,
            names: snapTargetsOf({ state }),
            words: mendingWordsOf({ words: state.voiceWords }),
          }).trim()
        : transcript.committed,
      pendingWords: transcript.isFinal ? '' : transcript.pendingWords,
      language: transcript.language === '' ? null : transcript.language,
      workspaceId: voiceWorkspaceOf({ state }),
      isFinal: transcript.isFinal,
      startedAtMs: phrase.startedAtMs,
      isOverReply: transcript.isOverReply === true,
      workingHeardId: heard !== null && isVoiceWorking({ state }) ? heard.id : null,
    },
  });
  if (transcript.isFinal) {
    void pumpSpoken({ getState, loadPorts });
  }
};
