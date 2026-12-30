import { MIN_OWN_MESSAGES } from './MIN_OWN_MESSAGES';

type Params = {
  readonly count: number;
};

export const tooFewLineOf = ({ count }: Params): string =>
  `Needs ${MIN_OWN_MESSAGES} messages of yours in the public channels you follow. Found ${count}.`;
