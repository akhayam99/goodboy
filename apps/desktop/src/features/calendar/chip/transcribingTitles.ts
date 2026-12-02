import type { TranscribePhase } from './callChipTranscribeTypes';

export const TRANSCRIBING_TITLES: Readonly<Record<TranscribePhase, string>> = {
  waiting: 'Waiting for the call',
  live: 'Transcribing',
  paused: 'Paused',
  'mic-only': 'I hear your mic only',
  'call-only': 'I hear the call only',
  writing: 'Saving the transcript',
  failed: "I can't transcribe",
};
