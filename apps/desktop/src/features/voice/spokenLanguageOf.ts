import type { SpokenLanguage } from './voiceTypes';

type Params = {
  readonly value: string | null | undefined;
};

export const SPOKEN_LANGUAGES: ReadonlyArray<SpokenLanguage> = ['it', 'en', 'es', 'fr', 'de'];

export const spokenLanguageOf = ({ value }: Params): SpokenLanguage | null =>
  SPOKEN_LANGUAGES.find((language) => language === value) ?? null;
