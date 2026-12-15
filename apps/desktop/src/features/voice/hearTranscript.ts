import type { VoicePorts } from '../commands/voicePorts';
import type { AppStore } from '../../store/store';
import type { VoiceTranscript } from './voiceTypes';

type Params = {
  readonly transcript: VoiceTranscript;
  readonly getState: () => AppStore;
  readonly ports: VoicePorts;
};

export const hearTranscript = async ({ transcript, getState, ports }: Params): Promise<void> => {
  const state = getState();
  const heard = state.voiceHeard;
  if (heard === null || heard.verdict !== 'listening') {
    return;
  }
  if (heard.captureId !== null && heard.captureId !== transcript.captureId) {
    return;
  }
  if (!transcript.isFinal) {
    state.voiceHearPartial({
      captureId: transcript.captureId,
      text: transcript.text,
      language: transcript.language,
    });
    return;
  }
  if (transcript.error !== undefined && transcript.error !== '') {
    state.voiceHearFailed({ error: transcript.error });
    return;
  }
  if (transcript.text.trim() === '') {
    state.voiceHearFailed({ error: null });
    return;
  }
  const language = transcript.language === '' ? null : transcript.language;
  await state.submitUtterance({ text: transcript.text, language, source: 'voice', ports });
};
