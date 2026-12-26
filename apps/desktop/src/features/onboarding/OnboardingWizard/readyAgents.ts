import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import type { ProviderAuthResults, ProviderDisplayInfo } from '../../providers/providers';
import {
  ACTIVE_CONNECT_PHASES,
  UNFINISHED_CONNECT_PHASES,
  type ProviderConnectMap,
} from '../../../store/slices/providers/types';

type Params = {
  readonly providers: ReadonlyArray<ProviderDisplayInfo>;
  readonly connect: ProviderConnectMap;
  readonly authResults: ProviderAuthResults | null;
};

export const readyAgents = ({
  providers,
  connect,
  authResults,
}: Params): ReadonlyArray<ProviderId> =>
  PROVIDER_IDS.filter((id) => {
    const { phase, wasReady } = connect[id];
    if (ACTIVE_CONNECT_PHASES.has(phase)) {
      return false;
    }
    const isUnproven = UNFINISHED_CONNECT_PHASES.has(phase) && !wasReady;
    if (authResults?.[id]?.reason?.kind === 'no_status' && isUnproven) {
      return false;
    }
    return providers.some((provider) => provider.id === id && provider.connection === 'connected');
  });
