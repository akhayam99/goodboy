import {
  DEFAULT_TRANSCRIBE_LANGUAGE,
  TRANSCRIBE_LANGUAGES,
  type TranscribeLanguage,
} from './transcribeLanguageSetting';

type Params = {
  readonly raw: string | null | undefined;
};

export const transcribeLanguageOf = ({ raw }: Params): TranscribeLanguage =>
  TRANSCRIBE_LANGUAGES.find((language) => language === raw) ?? DEFAULT_TRANSCRIBE_LANGUAGE;
