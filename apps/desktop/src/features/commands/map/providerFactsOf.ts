import { PROVIDER_CONNECT_CAPABILITIES, canLogout, isApiProvider } from '@goodboy/core/providers';
import { currentPlatform } from '../../../shared/platform';
import type { ProviderId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { PROVIDER_LABEL } from '../../providers/providerLabel';

type Params = {
  readonly state: AppStore;
  readonly id: ProviderId;
};

export type ProviderFacts = {
  readonly label: string;
  readonly isChecking: boolean;
  readonly canReauth: boolean;
  readonly willSignOutOnReauth: boolean;
  readonly canDisconnect: boolean;
};

export const providerFactsOf = ({ state, id }: Params): ProviderFacts | null => {
  const info = state.providers.find((candidate) => candidate.id === id);
  if (info === undefined) {
    return null;
  }
  const phase = state.providerConnect[id]?.phase ?? 'idle';
  const isSettled = phase === 'idle' || phase === 'cancelled' || phase === 'success';
  const isApi = isApiProvider({ id });
  const isCheckable = info.connection === 'connected' || info.connection === 'cannot_check';
  const isReady = isApi
    ? info.connection !== 'missing' && info.connection !== 'error' && info.connection !== 'unknown'
    : isCheckable && isSettled;
  const capability = PROVIDER_CONNECT_CAPABILITIES[id];
  return {
    label: PROVIDER_LABEL[id],
    isChecking: state.providerConnectionTests[id]?.isTesting === true,
    canReauth: isReady && !isApi && capability.tier !== 'manual',
    willSignOutOnReauth: capability.reauthSignsOut === true,
    canDisconnect: isReady && !isApi && canLogout({ id, platform: currentPlatform() }),
  };
};
