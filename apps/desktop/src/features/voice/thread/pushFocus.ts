import type { VoiceFocusRef } from '@goodboy/types';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly focus: ReadonlyArray<VoiceFocusRef>;
  readonly refs: ReadonlyArray<VoiceFocusRef>;
};

type RefParams = {
  readonly ref: VoiceFocusRef;
};

const refKeyOf = ({ ref }: RefParams): string => `${ref.kind}:${ref.id}`;

export const pushFocus = ({ focus, refs }: Params): ReadonlyArray<VoiceFocusRef> => {
  const seen = new Set<string>();
  return [...refs, ...focus]
    .filter((ref) => {
      const key = refKeyOf({ ref });
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .slice(0, VOICE_THREAD_LIMITS.focusKept);
};
