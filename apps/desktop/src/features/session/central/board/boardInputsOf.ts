import type { Agent, AgentId, OpenQuestion, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { isRunAskingOf } from '../../../auto/isRunAskingOf';
import { autoTreeWordOf } from '../../../auto/autoTreeWordOf';
import { runMountIdsOf } from '../../runMountIdsOf';
import { NO_TOUCHED_MOUNT_IDS, type TouchedMountIds } from '../../touchedMountIdsOf';
import { agentStateOf } from '../../../workTreeModel/agentStateOf';
import type { BoardAgent, BoardAsk, BoardLead } from './boardTypes';

type Params = {
  readonly agents: ReadonlyArray<Agent>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly runTurns: Readonly<Record<string, TurnState | undefined>>;
  readonly ownSpendByAgentId: ReadonlyMap<AgentId, number>;
  readonly endedAgentIds: ReadonlySet<AgentId>;
  readonly now: number;
  readonly touchedMountIds?: TouchedMountIds;
};

type BoardInputs = Readonly<{
  agents: ReadonlyArray<BoardAgent>;
  asks: ReadonlyArray<BoardAsk>;
  leads: ReadonlyArray<BoardLead>;
}>;

type IdParams = {
  readonly id: AgentId;
};

type ElapsedParams = {
  readonly agent: Agent;
  readonly now: number;
};

const elapsedOf = ({ agent, now }: ElapsedParams): number => {
  if (agent.startedAt === undefined) {
    return 0;
  }
  const start = Date.parse(agent.startedAt);
  const end = agent.completedAt === undefined ? now : Date.parse(agent.completedAt);
  const span = end - start;
  return Number.isFinite(span) && span > 0 ? span : 0;
};

export const boardInputsOf = ({
  agents,
  questions,
  views,
  runTurns,
  ownSpendByAgentId,
  endedAgentIds,
  now,
  touchedMountIds = NO_TOUCHED_MOUNT_IDS,
}: Params): BoardInputs => {
  const live = agents.filter((agent) => agent.deletedAt === undefined);
  const agentById = new Map<AgentId, Agent>(live.map((agent) => [agent.id, agent]));
  const rootIds = new Set<AgentId>(views.map((view) => view.tree.rootAgentId));
  const leadIdOf = ({ id }: IdParams): string | null => {
    const seen = new Set<AgentId>();
    let cursor: AgentId | undefined = id;
    while (cursor !== undefined && !seen.has(cursor)) {
      if (rootIds.has(cursor)) {
        return cursor;
      }
      seen.add(cursor);
      cursor = agentById.get(cursor)?.parentAgentId;
    }
    return null;
  };
  const boardAgents = live
    .filter((agent) => !rootIds.has(agent.id))
    .map((agent): BoardAgent => {
      const { run } = agentStateOf({
        agent,
        turn: undefined,
        openQuestions: questions.filter(
          (question) => question.status === 'open' && question.createdByAgentId === agent.id,
        ),
        isEnded: endedAgentIds.has(agent.id),
      });
      return {
        id: agent.id,
        leadId: leadIdOf({ id: agent.id }),
        mountId: agent.mountId ?? null,
        spendUsd: ownSpendByAgentId.get(agent.id) ?? 0,
        elapsedMs: elapsedOf({ agent, now }),
        isRunning: run === 'running',
        isBlocked: run === 'needsYou' && agent.status !== 'failed',
        isFailed: run === 'needsYou' && agent.status === 'failed',
      };
    });
  const leads = views.flatMap((view): ReadonlyArray<BoardLead> => {
    const root = agentById.get(view.tree.rootAgentId);
    if (root === undefined) {
      return [];
    }
    const { lead, run } = autoTreeWordOf({
      view,
      rootTurn: runTurns[root.id] ?? null,
      isEnded: endedAgentIds.has(root.id),
      isRunAsking: isRunAskingOf({ view, turnOf: ({ agentId }) => runTurns[agentId], questions }),
    });
    const isFailed = lead.reason === 'failed' && run === 'needsYou';
    return [
      {
        id: root.id,
        mountIds: runMountIdsOf({
          root: { id: root.id, mountId: root.mountId ?? null },
          members: live
            .filter((agent) => !rootIds.has(agent.id) && leadIdOf({ id: agent.id }) === root.id)
            .map((agent) => ({ id: agent.id, mountId: agent.mountId ?? null })),
          delegations: view.delegations,
          touchedMountIds,
        }),
        spendUsd: ownSpendByAgentId.get(root.id) ?? 0,
        elapsedMs: elapsedOf({ agent: root, now }),
        isRunning: run === 'running',
        isBlocked: run === 'needsYou' && !isFailed,
        isFailed,
      },
    ];
  });
  const asks = questions
    .filter((question) => question.status === 'open')
    .map((question): BoardAsk => {
      const asker =
        question.createdByAgentId === undefined
          ? undefined
          : agentById.get(question.createdByAgentId);
      return {
        id: question.id,
        mountId: asker?.mountId ?? null,
        leadId: asker === undefined ? null : leadIdOf({ id: asker.id }),
      };
    });
  return { agents: boardAgents, asks, leads };
};
