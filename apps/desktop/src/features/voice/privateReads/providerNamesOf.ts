import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';

type Params = { readonly providers: ReadonlyArray<ProviderId> };

export const providerNamesOf = ({ providers }: Params): string => {
  const names = providers.map((id) => PROVIDER_LABEL[id]);
  const last = names[names.length - 1] ?? '';
  return names.length < 2 ? last : `${names.slice(0, -1).join(', ')} and ${last}`;
};
