import { formatError } from '@goodboy/ui';
import type { VoicePorts } from '../commands/voicePorts';
import type { AppStore } from '../../store/store';
import type { VoiceTranscript } from './voiceTypes';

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

export const hearTranscript = async ({
  transcript,
  getState,
  loadPorts,
}: Params): Promise<void> => {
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
  const ports = await portsOrNull({ loadPorts });
  if (getState().voiceHeard?.id !== heard.id) {
    return;
  }
  if (ports === null) {
    getState().voiceMarkUnloaded({
      heardId: heard.id,
      said: transcript.committed.trim(),
      language,
    });
    return;
  }
  await getState().submitUtterance({
    text: transcript.committed,
    language,
    source: 'voice',
    ports,
  });
};
