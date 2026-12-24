import type { ReplySpeaking } from '../../../../features/voice/reply/replyTypes';
import { replyVoicesWith } from '../../../../features/voice/reply/replyVoicesWith';
import type { NoteReplyVoiceParams, SetFn } from '../types';

type Deps = {
  readonly set: SetFn;
};

export const createReplyNotes = ({ set }: Deps) => ({
  noteReplyVoice: ({ voice }: NoteReplyVoiceParams): void =>
    set(({ voiceReplyVoices: voices }) =>
      voices === null ? {} : { voiceReplyVoices: replyVoicesWith({ voices, voice }) },
    ),
  voiceReplyBegin: ({ replyId, key }: ReplySpeaking): void =>
    set({ voiceReplySpeaking: { replyId, key } }),
  voiceReplyEnd: (): void => set({ voiceReplySpeaking: null }),
});
