import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import type { ProviderAuthResults, ProviderDisplayInfo } from '../../providers/providers';
import {
  ACTIVE_CONNECT_PHASES,
  type ProviderConnectMap,
  type ProviderConnectPhase,
} from '../../../store/slices/providers/types';

type Params = {
  readonly providers: ReadonlyArray<ProviderDisplayInfo>;
  readonly connect: ProviderConnectMap;
  readonly authResults: ProviderAuthResults | null;
};

const UNFINISHED_PHASES: ReadonlySet<ProviderConnectPhase> = new Set<ProviderConnectPhase>([
  'failed',
  'blocked',
  'cancelled',
  'finished-unverified',
]);

export const readyAgents = ({
  providers,
  connect,
  authResults,
}: Params): ReadonlyArray<ProviderId> =>
  PROVIDER_IDS.filter((id) => {
    const { phase } = connect[id];
    if (ACTIVE_CONNECT_PHASES.has(phase)) {
      return false;
    }
    if (authResults?.[id]?.reason?.kind === 'no_status' && UNFINISHED_PHASES.has(phase)) {
      return false;
    }
    return providers.some((provider) => provider.id === id && provider.connection === 'connected');
  });
