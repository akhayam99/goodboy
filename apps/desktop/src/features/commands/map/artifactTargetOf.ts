import type { SessionId } from '@goodboy/types';
import type { ArtifactActionTarget } from '../../actions/types';
import { buildArtifactListRows } from '../../artifacts/artifactListRows';
import { askingAgentIdsOf } from '../../plans/askingAgentIdsOf';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly artifactId: string;
};

type RunningParams = Params & {
  readonly sessionId: SessionId;
};

const artifactOwnerOf = ({ state, artifactId }: Params): SessionId | null => {
  const holders: ReadonlyArray<{ readonly id: string; readonly ids: ReadonlyArray<string> }> = [
    ...Object.entries(state.sessionArtifacts).map(([id, items]) => ({
      id,
      ids: items.map((item) => String(item.id)),
    })),
    ...Object.entries(state.sessionPlans).map(([id, items]) => ({
      id,
      ids: items.map((item) => String(item.id)),
    })),
  ];
  const owner = holders.find((holder) => holder.ids.includes(artifactId));
  return sessionById(state.sessions, owner?.id)?.id ?? null;
};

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
  const sessionId = artifactOwnerOf({ state, artifactId });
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
