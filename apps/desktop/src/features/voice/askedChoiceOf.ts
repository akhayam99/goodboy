import type { VoiceTurnItem } from '@goodboy/types';

type Params = {
  readonly question: string;
  readonly options: ReadonlyArray<string>;
};

export const askedChoiceOf = ({ question, options }: Params): VoiceTurnItem => ({
  kind: 'choice',
  question,
  options,
  picked: null,
  askedAt: Date.now(),
});
