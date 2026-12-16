import type { SessionId } from '@goodboy/types';
import type { ArtifactActionTarget } from '../../actions/types';
import { buildArtifactListRows } from '../../artifacts/artifactListRows';
import { askingAgentIdsOf } from '../../plans/askingAgentIdsOf';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly artifactId: string;
};

type RunningParams = Params & {
  readonly sessionId: SessionId;
};

const ownerOf = ({ state, artifactId }: Params): SessionId | null =>
  state.sessions.find(
    (session) =>
      (state.sessionArtifacts[session.id] ?? []).some((artifact) => artifact.id === artifactId) ||
      (state.sessionPlans[session.id] ?? []).some((plan) => plan.id === artifactId),
  )?.id ?? null;

const isRunningOf = ({ state, artifactId, sessionId }: RunningParams): boolean => {
  const questions = state.sessionOpenQuestions[sessionId] ?? [];
  const row = buildArtifactListRows({
    plans: state.sessionPlans[sessionId] ?? [],
    artifacts: state.sessionArtifacts[sessionId] ?? [],
    generations: [],
    agents: state.sessionPhaseRuns[sessionId] ?? [],
    openQuestions: questions,
    now: Date.now(),
    revising: new Map(),
    autoViews: state.autoTreeViews[sessionId] ?? [],
    askingAgentIds: askingAgentIdsOf({ questions }),
  }).find((candidate) => candidate.id === `artifact:${artifactId}`);
  return row !== undefined && row.isPlanRunning;
};

export const artifactTargetOf = ({ state, artifactId }: Params): ArtifactActionTarget | null => {
  const sessionId = ownerOf({ state, artifactId });
  if (sessionId === null) {
    return null;
  }
  const stored =
    (state.sessionArtifacts[sessionId] ?? []).find((artifact) => artifact.id === artifactId) ??
    (state.sessionPlans[sessionId] ?? []).find((plan) => plan.id === artifactId);
  if (stored === undefined) {
    return null;
  }
  return {
    kind: 'artifact',
    sessionId,
    subject: {
      kind: 'stored',
      artifactId: stored.id,
      isPlanRunning: isRunningOf({ state, artifactId, sessionId }),
    },
  };
};
