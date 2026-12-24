import type { VoiceFocusRef, VoiceThreadRecord } from '@goodboy/types';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly thread: VoiceThreadRecord;
};

export const focusWithRowsOf = ({ thread }: Params): ReadonlyArray<VoiceFocusRef> => {
  const rows =
    thread.turns
      .slice(-VOICE_THREAD_LIMITS.turnsKept)
      .flatMap((turn) => (turn.rows === undefined ? [] : [turn.rows]))
      .at(-1) ?? [];
  return [...thread.focus, ...rows.map((row, index) => ({ ...row, listAt: index + 1 }))];
};
