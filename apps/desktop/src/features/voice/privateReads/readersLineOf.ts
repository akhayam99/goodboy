import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';

type Params = { readonly readers: ReadonlyArray<ProviderId> };

export const readersLineOf = ({ readers }: Params): string => {
  const [first, ...rest] = readers.map((id) => PROVIDER_LABEL[id]);
  if (first === undefined) {
    return '';
  }
  return rest.length === 0
    ? `Read by ${first}.`
    : `Read by ${first}, then ${rest.join(', then ')} if ${first} doesn't answer. This is your order.`;
};
