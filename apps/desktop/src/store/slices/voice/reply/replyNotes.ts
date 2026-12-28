import type { ReplySpeaking, ReplyTold } from '../../../../features/voice/reply/replyTypes';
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
    set({ voiceReplySpeaking: { replyId, key }, voiceReplyNote: null }),
  voiceReplyTell: ({ key, note }: ReplyTold): void => set({ voiceReplyNote: { key, note } }),
  voiceReplyEnd: (): void =>
    set(({ voiceReplyNote: told }) => ({
      voiceReplySpeaking: null,
      voiceReplyNote:
        told?.note.kind === 'heard' ? { ...told, note: { ...told.note, kind: 'was-heard' } } : told,
    })),
});
