import { customRunOf, isApiProvider, providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';

export const SIGN_IN_ROUTE = 'Sign in';

type Params = {
  readonly provider: ProviderId;
  readonly model: string;
  readonly keyLabel?: string | null;
};

export const runRouteOf = ({ provider, model, keyLabel = null }: Params): string | null => {
  const flags = providerFlags({ id: provider });
  if (flags.hasCustomEndpoint) {
    return customRunOf({ model })?.name ?? null;
  }
  if (keyLabel !== null) {
    return keyLabel;
  }
  if (flags.hasAcpAgent || isApiProvider({ id: provider })) {
    return null;
  }
  return SIGN_IN_ROUTE;
};
