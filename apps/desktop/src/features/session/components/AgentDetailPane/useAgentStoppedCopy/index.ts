import type { Agent, ProviderId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useAgentRouting } from '../../../../../shared/hooks/useAgentRouting';
import { providerIdOf } from '../../../../../shared/utils/providerIdOf';
import { agentStoppedCopy, type AgentStoppedCopy } from '../agentStoppedCopy';

type Params = {
  readonly session: Session;
  readonly agent: Agent;
  readonly isAutoChild: boolean;
};

export type AgentStoppedView = {
  readonly copy: AgentStoppedCopy;
  readonly provider: ProviderId;
};

export const useAgentStoppedCopy = ({ session, agent, isAutoChild }: Params): AgentStoppedView => {
  const routing = useAgentRouting({ agent });
  const authResults = useAppStore((state) => state.authResults);
  const provider =
    providerIdOf({ value: routing?.provider ?? null }) ??
    agent.providerOverride ??
    session.providerPreference.defaultProvider;
  const isProviderConnected = authResults?.[provider]?.state !== 'disconnected';
  return {
    copy: agentStoppedCopy({ agent, provider, isProviderConnected, isAutoChild }),
    provider,
  };
};
