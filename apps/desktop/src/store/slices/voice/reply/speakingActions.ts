import type { ReplySpeaking } from '../../../../features/voice/reply/replyTypes';
import type { SetFn } from '../types';

type Deps = {
  readonly set: SetFn;
};

export const createSpeakingActions = ({ set }: Deps) => ({
  voiceReplyBegin: ({ replyId, key }: ReplySpeaking): void =>
    set({ voiceReplySpeaking: { replyId, key } }),
  voiceReplyEnd: (): void => set({ voiceReplySpeaking: null }),
});
