import { offeredLanguagesOf } from '../offeredLanguagesOf';
import type { SpokenLanguage } from '../voiceTypes';
import type { ReplyVoice, ReplyVoices } from './replyTypes';

type Params = {
  readonly voices: ReplyVoices | null;
  readonly spoken: ReadonlyArray<SpokenLanguage>;
};

export const replyVoicesOfferedOf = ({ voices, spoken }: Params): ReadonlyArray<ReplyVoice> => {
  if (voices === null || !voices.isSupported) {
    return [];
  }
  const offered: ReadonlyArray<string> = offeredLanguagesOf({ spoken });
  return voices.voices.filter(
    ({ language, model }) =>
      offered.includes(language) && model.state !== 'not-offered' && model.state !== 'unpublished',
  );
};
