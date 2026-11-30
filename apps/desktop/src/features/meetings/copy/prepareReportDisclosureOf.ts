import { formatInteger } from '../../../shared/utils/formatInteger';

type Params = {
  readonly words: number;
  readonly providerLabel: string;
};

export const prepareReportDisclosureOf = ({ words, providerLabel }: Params): string =>
  `Sends ${formatInteger(words)} words to ${providerLabel}. A copy may remain in your provider's own history.`;
