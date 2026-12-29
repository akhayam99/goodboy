import { pluralize } from '../../../shared/utils/pluralize';
import type { SetupOffer } from '../newWorktreeSettings';

type Params = {
  readonly offer: SetupOffer;
};

export const carriedLineOf = ({ offer }: Params): string => {
  if (offer.carried === 0 && offer.skipped === 0) {
    return '';
  }
  const copied =
    offer.carried === 0 ? 'Copied no file.' : `Copied ${pluralize(offer.carried, 'file')}.`;
  return offer.skipped === 0
    ? copied
    : `${copied} ${pluralize(offer.skipped, 'file')} left where they were.`;
};
