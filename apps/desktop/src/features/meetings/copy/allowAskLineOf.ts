import { formatInteger } from '../../../shared/utils/formatInteger';

type Params = {
  readonly words: number;
  readonly providerLabel: string;
};

export const allowAskLineOf = ({ words, providerLabel }: Params): string =>
  `Each question sends about ${formatInteger(words)} words to ${providerLabel}. Turn it off any time.`;
