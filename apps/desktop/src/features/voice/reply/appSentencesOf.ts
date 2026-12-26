import { APP_SENTENCES, type AppSentences } from './appSentences';

type Params = {
  readonly language: string | null;
};

const SENTENCES: ReadonlyMap<string, AppSentences> = new Map(Object.entries(APP_SENTENCES));

export const appSentencesOf = ({ language }: Params): AppSentences | null =>
  language === null ? null : (SENTENCES.get(language) ?? null);
