import type { AutoDelegation, AutoTree } from '@goodboy/db';
import type { Agent, AgentId, MountId, SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import { leadHeldMountIdsOf } from './leadHeldMountIdsOf';

type TreeFact = {
  readonly tree: Pick<
    AutoTree,
    'phase' | 'stopState' | 'generation' | 'rootAgentId' | 'activeRunId'
  >;
  readonly delegations: ReadonlyArray<
    Pick<AutoDelegation, 'generation' | 'target' | 'state' | 'settledAt'>
  >;
};

type Params = {
  readonly state: Pick<AppState, 'sessionPhaseRuns' | 'agentTurnDestination'> & {
    readonly autoTreeViews: Readonly<Record<string, ReadonlyArray<TreeFact>>>;
  };
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly isByHand?: boolean;
};

type RootParams = {
  readonly agents: ReadonlyArray<Pick<Agent, 'id' | 'mountId'>>;
  readonly rootAgentId: AgentId;
};

const rootMountIdOf = ({ agents, rootAgentId }: RootParams): string | null | undefined => {
  const root = agents.find((agent) => agent.id === rootAgentId);
  return root === undefined ? undefined : (root.mountId ?? null);
};

export const isMountInUse = ({ state, sessionId, mountId, isByHand = false }: Params): boolean => {
  const agents = state.sessionPhaseRuns?.[sessionId] ?? [];
  const isAgentOnIt = agents.some((agent) => {
    if (agent.status !== 'running' && agent.status !== 'blocked') {
      return false;
    }
    const destination = state.agentTurnDestination?.[agent.id] ?? null;
    return destination !== null && destination.kind === 'mount' && destination.mountId === mountId;
  });
  if (isAgentOnIt) {
    return true;
  }
  const held = leadHeldMountIdsOf({
    isByHand,
    trees: (state.autoTreeViews?.[sessionId] ?? []).map(({ tree, delegations }) => ({
      tree,
      delegations,
      rootMountId: rootMountIdOf({ agents, rootAgentId: tree.rootAgentId }),
    })),
  });
  return held === 'all' || held.has(mountId);
};
