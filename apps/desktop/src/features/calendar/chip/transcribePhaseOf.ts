import type { MeetingRecorderSnapshot } from '@goodboy/types';
import type { TranscribePhase } from './callChipTranscribeTypes';

type Params = {
  readonly snapshot: MeetingRecorderSnapshot;
};

export const transcribePhaseOf = ({ snapshot }: Params): TranscribePhase | null => {
  if (snapshot.state === 'paused') {
    return 'paused';
  }
  if (snapshot.state === 'stopping') {
    return 'writing';
  }
  if (snapshot.state === 'failed') {
    return 'failed';
  }
  if (snapshot.state !== 'recording') {
    return null;
  }
  const isMic = snapshot.mic === 'capturing';
  const isCall = snapshot.system === 'capturing';
  if (isMic && !isCall) {
    return 'mic-only';
  }
  if (isCall && !isMic) {
    return 'call-only';
  }
  return snapshot.hasHeardCall ? 'live' : 'waiting';
};
