import { providersProvenOpen } from '@goodboy/core/providers';
import type { ProviderAgentTurns } from '@goodboy/db';
import type { ProviderId } from '@goodboy/types';
import type { AppStore } from '../../store';

type Params = {
  readonly state: Pick<AppStore, 'providerLimits' | 'providerStrikes'>;
  readonly atLimit: ReadonlyArray<ProviderId>;
  readonly turns: ReadonlyArray<ProviderAgentTurns>;
};

export const atLimitAfterRuns = ({ state, atLimit, turns }: Params): ReadonlyArray<ProviderId> => {
  const proven = providersProvenOpen({
    limits: state.providerLimits ?? {},
    runs: turns,
    strikes: state.providerStrikes ?? {},
  });
  return atLimit.filter((provider) => !proven.includes(provider));
};
