import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';

export type ProviderGroups = Readonly<{
  lead: ReadonlyArray<ProviderId>;
  notConnected: ReadonlyArray<ProviderId>;
}>;

type Params = {
  readonly connected: ReadonlyArray<ProviderId>;
};

export const groupsOfProviders = ({ connected }: Params): ProviderGroups => ({
  lead: connected,
  notConnected: PROVIDER_IDS.filter((id) => !connected.includes(id)),
});
