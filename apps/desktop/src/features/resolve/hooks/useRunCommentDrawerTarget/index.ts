import type { Agent, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectOpenDrawer } from '../../../../store/slices/drawer/selectOpenDrawer';
import { captureLocation } from '../../../../store/slices/navigation/captureLocation';
import type { AppState } from '../../../../store/types';
import { agentThreadIds } from '../../../session/agentThreadIds';

export type RunCommentDrawerTarget = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
};

type Params = {
  readonly state: AppState;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

const runAgentOf = ({ state }: Params): Agent | null => {
  const open = selectOpenDrawer(state);
  if (open?.kind !== 'conversation') {
    return null;
  }
  const { place } = captureLocation({ state });
  if (place.at !== 'session' || place.sessionId !== open.sessionId) {
    return null;
  }
  const { agentId, target } = place.view;
  if (agentId === null || target?.kind === 'branch') {
    return null;
  }
  const agent = (state.sessionPhaseRuns[open.sessionId] ?? NO_AGENTS).find(
    (candidate) => candidate.id === agentId,
  );
  if (agent?.sourceKind !== 'comment_run') {
    return null;
  }
  return agentThreadIds(agent).includes(open.payload.threadId) ? agent : null;
};

export const useRunCommentDrawerTarget = (): RunCommentDrawerTarget | null => {
  const agent = useAppStore((state) => runAgentOf({ state }));
  return agent === null ? null : { sessionId: agent.sessionId, agent };
};
