import type { ProviderId } from '@goodboy/types';
import type { AppStore } from '../../store';
import { accountIdOf } from './accountIdOf';
import { accountPlanOf } from './accountPlanOf';

type Params = {
  readonly state: Pick<AppStore, 'providers' | 'authResults' | 'providerLimits'>;
  readonly providerId: ProviderId;
};

export type ProviderAccount = {
  readonly accountId: string;
  readonly plan: string | null;
};

export const accountOf = ({ state, providerId }: Params): ProviderAccount => ({
  accountId: accountIdOf({ providers: state.providers, providerId }),
  plan: accountPlanOf({ state, providerId }),
});
