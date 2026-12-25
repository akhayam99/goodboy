import type { VoiceLanguageChoice } from '../../../store/slices/voice/state';
import { languageNameOf } from '../languageNameOf';
import { offeredLanguagesOf } from '../offeredLanguagesOf';
import type { SpokenLanguage } from '../voiceTypes';
import type { ReplyVoices } from './replyTypes';

type Params = {
  readonly voices: ReplyVoices | null;
  readonly spoken: ReadonlyArray<SpokenLanguage>;
  readonly choice: VoiceLanguageChoice;
};

export const writtenRepliesLineOf = ({ voices, spoken, choice }: Params): string | null => {
  if (voices === null || !voices.isSupported) {
    return null;
  }
  const used: ReadonlyArray<string> = [...offeredLanguagesOf({ spoken }), choice];
  const names = voices.voices
    .filter(({ language, model }) => model.state === 'unpublished' && used.includes(language))
    .map(({ language }) => languageNameOf({ code: language }) ?? language);
  return names.length === 0 ? null : `Replies in ${names.join(' and ')} stay written.`;
};
