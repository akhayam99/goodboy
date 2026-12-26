import {
  PROVIDER_CONNECT_CAPABILITIES,
  PROVIDER_LIFECYCLE_COMMANDS,
} from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { currentPlatform } from '../../../../../shared/platform';
import { useAppStore } from '../../../../../store';
import { accountPlanOf } from '../../../../../store/slices/providers/accountPlanOf';
import { agentVersionOf } from '../../../agentVersionOf';
import { canPlanRunAgent } from '../../../canPlanRunAgent';
import { PROVIDER_LABEL } from '../../../providerLabel';
import { weekLeftOf } from '../../../weekLeftOf';
import type { AgentFacts } from '../agentFacts';
import { agentInstallOf } from '../agentInstallOf';

type Params = {
  readonly providerId: ProviderId;
};

export const useAgentFacts = ({ providerId }: Params): AgentFacts => {
  const info = useAppStore(
    (state) => state.providers.find((provider) => provider.id === providerId) ?? null,
  );
  const auth = useAppStore((state) => state.authResults?.[providerId] ?? null);
  const plan = useAppStore((state) => accountPlanOf({ state, providerId }));
  const limits = useAppStore((state) => state.providerLimits[providerId]);
  const connect = useAppStore((state) => state.providerConnect[providerId]);
  const lifecycle = useAppStore((state) => state.providerLifecycle[providerId]);
  const isRefused = useAppStore((state) => {
    const health = state.providerHealth[providerId];
    return health?.standing === 'signed_out' || health?.isBreakerOpen === true;
  });
  const wasGood = useAppStore(
    (state) => (state.providerHealth[providerId]?.evidence.lastGoodAt ?? null) !== null,
  );
  const isConnected = info?.connection === 'connected';
  const isOut = isRefused && connect.phase !== 'success';
  const isSignedIn = !isOut && (isConnected || connect.phase === 'success');
  const hasEnded = isOut && (isConnected || wasGood);
  return {
    providerId,
    label: PROVIDER_LABEL[providerId],
    product: agentVersionOf({ providerId, version: info?.version ?? null }),
    install: agentInstallOf({ info, reason: auth?.reason ?? null, lifecycle }),
    installCommand: PROVIDER_LIFECYCLE_COMMANDS[providerId]?.install?.[currentPlatform()] ?? null,
    willSignOutFirst: PROVIDER_CONNECT_CAPABILITIES[providerId].reauthSignsOut && isConnected,
    connect,
    proof: {
      isSignedIn,
      hasEnded,
      isVerified: auth?.reason?.kind !== 'no_status',
      identity: connect.identity ?? info?.identity ?? null,
      plan,
      weekLeft: weekLeftOf({ limits }),
      endsAt: auth?.endsAt ?? null,
      canWork: canPlanRunAgent({ providerId, plan }),
    },
  };
};
