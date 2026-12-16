import type { VoiceHeard } from './state';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly heardId: string;
  readonly patch: Partial<VoiceHeard>;
};

export const patchHeard = ({ set, heardId, patch }: Params): void => {
  set((state) => {
    const heard = state.voiceHeard;
    if (heard === null || heard.id !== heardId) {
      return {};
    }
    return { voiceHeard: { ...heard, ...patch } };
  });
};
