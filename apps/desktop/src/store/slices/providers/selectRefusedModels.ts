import type { AppStore } from '../../store';
import { accountIdOf } from './accountIdOf';
import { accountPlanOf } from './accountPlanOf';
import type { UnavailableModel } from './unavailableModelsSetting';

export type RefusedModelsState = Partial<
  Pick<AppStore, 'unavailableModels' | 'providers' | 'authResults' | 'providerLimits'>
>;

type Params = {
  readonly state: RefusedModelsState;
};

type LiveParams = Params & {
  readonly entry: UnavailableModel;
};

const isLive = ({ state, entry }: LiveParams): boolean => {
  const providers = state.providers ?? [];
  if (entry.accountId !== accountIdOf({ providers, providerId: entry.providerId })) {
    return false;
  }
  const plan = accountPlanOf({ state, providerId: entry.providerId });
  return entry.plan === null || plan === null || entry.plan === plan;
};

export const selectRefusedModels = ({ state }: Params): ReadonlyArray<UnavailableModel> =>
  (state.unavailableModels ?? []).filter((entry) => isLive({ state, entry }));
