import type { ProviderId } from '@goodboy/types';
import { providersCoolingDown } from '../../../features/providers/taskModelRouting';
import type { HelperPoolParams } from './helperPoolTypes';

type Params = Pick<HelperPoolParams, 'get' | 'avoid'>;

export const unsteadyProvidersOf = ({ get, avoid }: Params): ReadonlyArray<ProviderId> => [
  ...providersCoolingDown({ cooldowns: get().helperProviderFailures ?? {}, nowMs: Date.now() }),
  ...(avoid?.() ?? []),
];
