import type { VoiceContext } from '@goodboy/core/voice';
import type { VoiceThreadRecord } from '@goodboy/types';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly thread: VoiceThreadRecord;
  readonly now: number;
};

export const voiceContextOf = ({ thread, now }: Params): VoiceContext => ({
  now: new Date(now).toISOString(),
  summary: thread.summary,
  focus: thread.focus.map((ref) => ({ kind: ref.kind, label: ref.label })),
  turns: thread.turns.slice(-VOICE_THREAD_LIMITS.turnsKept),
});
