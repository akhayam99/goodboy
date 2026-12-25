import type { BackgroundPool } from '@goodboy/core/providers';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { liveEnabledProviders } from '../../runtime/models/liveEnabledProviders';
import { selectBlockedModels } from '../providers/selectBlockedModels';
import { helperOutageOf } from './helperOutageOf';
import type { HelperPoolParams } from './helperPoolTypes';
import { unsteadyProvidersOf } from './unsteadyProvidersOf';

export const helperPoolOf = ({ workspaceId = null, ...rest }: HelperPoolParams): BackgroundPool => {
  const { get, sessionId } = rest;
  const connected = autoRoutableProviders({ providers: get().providers });
  return {
    connectedProviders: connected,
    enabledProviders: liveEnabledProviders({ state: get(), sessionId, workspaceId }) ?? null,
    coolingDownProviders: [
      ...connected.filter(
        (providerId) => helperOutageOf({ ...rest, workspaceId, providerId }) !== null,
      ),
      ...unsteadyProvidersOf(rest),
    ],
    hidden: selectBlockedModels({ state: get() }),
  };
};
