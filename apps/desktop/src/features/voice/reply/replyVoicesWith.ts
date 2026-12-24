import { newerModelStatusOf } from '../../../shared/speechModel/newerModelStatusOf';
import type { ReplyVoice, ReplyVoices } from './replyTypes';

type Params = {
  readonly voices: ReplyVoices;
  readonly voice: ReplyVoice;
};

export const replyVoicesWith = ({ voices, voice }: Params): ReplyVoices => ({
  ...voices,
  voices: voices.voices.map((known) =>
    known.language === voice.language
      ? { ...known, model: newerModelStatusOf({ current: known.model, incoming: voice.model }) }
      : known,
  ),
});
