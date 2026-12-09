import { AUTO_OWN_PROVIDERS } from '@goodboy/core/auto';
import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';

export type ProviderGroups = Readonly<{
  lead: ReadonlyArray<ProviderId>;
  chatOnly: ReadonlyArray<ProviderId>;
  notConnected: ReadonlyArray<ProviderId>;
}>;

type Params = {
  readonly connected: ReadonlyArray<ProviderId>;
};

export const groupsOfProviders = ({ connected }: Params): ProviderGroups => ({
  lead: connected.filter((id) => AUTO_OWN_PROVIDERS.includes(id)),
  chatOnly: connected.filter((id) => !AUTO_OWN_PROVIDERS.includes(id)),
  notConnected: PROVIDER_IDS.filter((id) => !connected.includes(id)),
});
