import type { AgentId, SessionId } from '@goodboy/types';
import {
  resolveArtifactGenerations,
  type ArtifactGeneration,
} from '../../artifacts/artifactCollection';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const artifactGenerationsOf = ({
  state,
  sessionId,
}: Params): ReadonlyArray<ArtifactGeneration> => {
  const agents = state.sessionPhaseRuns[sessionId] ?? [];
  const activeAgentIds = new Set<AgentId>();
  const runningAgentIds = new Set<AgentId>();
  for (const agent of agents) {
    const kind = state.agentTurnState[agent.id]?.kind ?? null;
    if (kind === 'running') {
      runningAgentIds.add(agent.id);
    }
    if (kind === 'running' || kind === 'starting') {
      activeAgentIds.add(agent.id);
    }
  }
  const verifications = Object.fromEntries(
    agents.flatMap((agent) => {
      const verification = state.wireframeScoutVerification[agent.id];
      return verification === undefined ? [] : [[agent.id, verification]];
    }),
  );
  return resolveArtifactGenerations({
    agents,
    artifacts: state.sessionArtifacts[sessionId] ?? [],
    activeAgentIds,
    runningAgentIds,
    openQuestions: state.sessionOpenQuestions[sessionId] ?? [],
    verifications,
  });
};
