import { useMemo } from 'react';
import type { Agent, ProviderId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useAgentRoutings } from '../../../../../shared/hooks/useAgentRoutings';
import { providerIdOf } from '../../../../../shared/utils/providerIdOf';
import { AGENT_KIND_META, classifyAgent } from '../../../../session/agent-kind';

export type CardWorkers = Readonly<{
  role: string | null;
  providers: ReadonlyArray<ProviderId>;
}>;

type Params = {
  readonly sessionId: SessionId;
  readonly isShown: boolean;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const useCardWorkers = ({ sessionId, isShown }: Params): CardWorkers => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const running = useMemo(
    () => (isShown ? agents.filter((agent) => agent.status === 'running') : NO_AGENTS),
    [agents, isShown],
  );
  const agentIds = useMemo(
    () => (running.length === 0 ? EMPTY_ARRAY : running.map((agent) => agent.id)),
    [running],
  );
  const routings = useAgentRoutings({ sessionId, agentIds });
  return useMemo(() => {
    const [only] = running;
    const providers = agentIds.flatMap(
      (id) => providerIdOf({ value: routings.get(id)?.provider ?? null }) ?? [],
    );
    return {
      role:
        running.length === 1 && only !== undefined
          ? AGENT_KIND_META[classifyAgent({ agent: only, override: null })].noun
          : null,
      providers: [...new Set(providers)],
    };
  }, [running, agentIds, routings]);
};
