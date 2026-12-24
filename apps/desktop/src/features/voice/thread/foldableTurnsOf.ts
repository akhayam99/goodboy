import type { VoiceThreadRecord, VoiceTurn } from '@goodboy/types';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly thread: VoiceThreadRecord;
};

export const foldableTurnsOf = ({ thread }: Params): ReadonlyArray<VoiceTurn> =>
  thread.turns.length < VOICE_THREAD_LIMITS.turnsFoldAt
    ? []
    : thread.turns
        .slice(0, thread.turns.length - VOICE_THREAD_LIMITS.turnsKept)
        .slice(0, VOICE_THREAD_LIMITS.turnsFoldAt);
