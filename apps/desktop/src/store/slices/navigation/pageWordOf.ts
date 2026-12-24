import type { AgentId, SessionId } from '@goodboy/types';
import { agentLabelOf } from '../../../features/auto/graph/agentLabelOf';
import {
  AGENT_KIND_META,
  classifyAgent,
  resolveRootAgent,
} from '../../../features/session/agent-kind';
import { LENS_LABEL } from '../../../features/session/lens-labels';
import { NAMES } from '../../../shared/utils/names';
import type { AppState } from '../../types';
import type { Place } from './types';

type Params = {
  readonly state: AppState;
  readonly place: Extract<Place, { readonly at: 'session' }>;
};

type AgentParams = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

const agentWordOf = ({ state, sessionId, agentId }: AgentParams): string | null => {
  const agents = state.sessionPhaseRuns[sessionId] ?? [];
  const agent = agents.find((candidate) => candidate.id === agentId);
  if (agent === undefined) {
    return null;
  }
  const kind = classifyAgent({ agent, override: state.agentKindOverride[agentId] ?? null });
  const { noun } = AGENT_KIND_META[kind];
  const rootId = resolveRootAgent({ agents, agentId })?.id ?? agentId;
  const view = (state.autoTreeViews[sessionId] ?? []).find(
    (candidate) => candidate.tree.rootAgentId === rootId,
  );
  if (rootId === agentId || view === undefined) {
    return noun;
  }
  return agentLabelOf({ view, agents, agentId }) ?? noun;
};

export const pageWordOf = ({ state, place }: Params): string | null => {
  const { sessionId, view } = place;
  const { target } = view;
  if (target?.kind === 'artifact') {
    return 'Artifact';
  }
  if (view.agentId !== null) {
    return agentWordOf({ state, sessionId, agentId: view.agentId });
  }
  if (target?.kind === 'branch') {
    return target.tab === 'files' ? NAMES.changes : NAMES.branch;
  }
  return view.lens === null ? NAMES.overview : LENS_LABEL[view.lens];
};
