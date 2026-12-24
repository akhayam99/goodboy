import type { VoiceThreadRecord } from '@goodboy/types';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly thread: VoiceThreadRecord | null;
};

export const isMemoryTainted = ({ thread }: Params): boolean =>
  thread !== null &&
  thread.turns.slice(-VOICE_THREAD_LIMITS.turnsKept).some((turn) => turn.isTainted === true);
