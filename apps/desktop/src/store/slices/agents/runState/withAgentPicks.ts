import type { Agent, SessionId } from '@goodboy/types';
import type { AutoChildRouting } from '../../../../features/auto/autoChildRoutingOf';
import type { AppState } from '../../../types';

type Params = {
  readonly state: Pick<
    AppState,
    'sessionPhaseRuns' | 'agentProviderOverride' | 'agentModelOverride' | 'agentEffortOverride'
  >;
  readonly sessionId: SessionId;
  readonly picks: ReadonlyMap<Agent['id'], AutoChildRouting>;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const withAgentPicks = ({ state, sessionId, picks }: Params): Params['state'] => {
  if (picks.size === 0) {
    return state;
  }
  const agentProviderOverride = { ...state.agentProviderOverride };
  const agentModelOverride = { ...state.agentModelOverride };
  const agentEffortOverride = { ...state.agentEffortOverride };
  for (const [agentId, pick] of picks) {
    if (pick.providerOverride !== undefined) {
      agentProviderOverride[agentId] = pick.providerOverride;
    }
    if (pick.modelOverride !== undefined) {
      agentModelOverride[agentId] = pick.modelOverride;
    }
    if (pick.effort !== undefined) {
      agentEffortOverride[agentId] = pick.effort;
    }
  }
  return {
    sessionPhaseRuns: {
      ...state.sessionPhaseRuns,
      [sessionId]: (state.sessionPhaseRuns[sessionId] ?? NO_AGENTS).map((agent) => {
        const pick = picks.get(agent.id);
        return pick === undefined ? agent : { ...agent, ...pick };
      }),
    },
    agentProviderOverride,
    agentModelOverride,
    agentEffortOverride,
  };
};
