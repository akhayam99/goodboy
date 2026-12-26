import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: string;
};

export const shownLeadIdOf = ({ state, sessionId }: Params): AgentId | null => {
  const id = brandId<SessionId>({ value: sessionId });
  const agents = state.sessionPhaseRuns[id] ?? [];
  const roots = new Set<string>(
    (state.autoTreeViews[id] ?? []).map((view) => view.tree.rootAgentId),
  );
  const visited = new Set<string>();
  let current: AgentId | null = state.selectedAgentId[id] ?? null;
  while (current !== null && !visited.has(current)) {
    if (roots.has(current)) {
      return current;
    }
    visited.add(current);
    const shown: AgentId = current;
    current = agents.find((agent) => agent.id === shown)?.parentAgentId ?? null;
  }
  return null;
};
