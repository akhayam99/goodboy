import type { RunState } from '@goodboy/core/run-state';
import type { Agent, AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import { autoTreeWordOf } from '../../../features/auto/autoTreeWordOf';
import { isRunAskingOf } from '../../../features/auto/isRunAskingOf';
import { liveAutoViewsOf } from '../../../features/auto/liveAutoViewsOf';
import { agentStateOf } from '../../../features/workTreeModel/agentStateOf';
import type { AppState } from '../../types';
import type { AutoViewState } from '../../slices/auto-view/state';

export type RunStatesState = Pick<AppState, 'sessionPhaseRuns' | 'agentTurnState'> &
  Partial<Pick<AppState, 'sessionOpenQuestions'> & Pick<AutoViewState, 'autoTreeViews'>>;

export type AgentRunState = Readonly<{
  agentId: AgentId;
  run: RunState;
}>;

type Params = {
  readonly state: RunStatesState;
  readonly sessionId: SessionId;
  readonly endedAgentIds: ReadonlySet<AgentId>;
};

type AskParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly agent: Agent;
};

const NO_RUNS: ReadonlyArray<AgentRunState> = [];

const NO_QUESTIONS: ReadonlyArray<OpenQuestion> = [];

const askedOf = ({ questions, agent }: AskParams): ReadonlyArray<OpenQuestion> =>
  questions.filter(
    (question) => question.status === 'open' && question.createdByAgentId === agent.id,
  );

export const sessionRunStatesOf = ({
  state,
  sessionId,
  endedAgentIds,
}: Params): ReadonlyArray<AgentRunState> => {
  const agents = (state.sessionPhaseRuns[sessionId] ?? []).filter(
    (agent) => agent.deletedAt === undefined,
  );
  if (agents.length === 0) {
    return NO_RUNS;
  }
  const turns = state.agentTurnState;
  const views = liveAutoViewsOf({ views: state.autoTreeViews?.[sessionId] ?? [], agents });
  const questions = state.sessionOpenQuestions?.[sessionId] ?? NO_QUESTIONS;
  return agents.map((agent) => {
    const turn = turns[agent.id];
    const isEnded = endedAgentIds.has(agent.id);
    const view = views.find((candidate) => candidate.tree.rootAgentId === agent.id);
    if (view !== undefined) {
      return {
        agentId: agent.id,
        run: autoTreeWordOf({
          view,
          rootTurn: turn ?? null,
          isEnded,
          isRunAsking: isRunAskingOf({ view, turnOf: ({ agentId }) => turns[agentId], questions }),
        }).run,
      };
    }
    return {
      agentId: agent.id,
      run: agentStateOf({
        agent,
        turn,
        openQuestions: askedOf({ questions, agent }),
        isEnded,
      }).run,
    };
  });
};
