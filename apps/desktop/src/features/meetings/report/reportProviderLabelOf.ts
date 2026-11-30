import { PROVIDER_LABEL } from '../../providers/providerLabel';

type Params = {
  readonly provider: string;
};

export const reportProviderLabelOf = ({ provider }: Params): string =>
  Object.entries(PROVIDER_LABEL).find(([id]) => id === provider)?.[1] ?? provider;
