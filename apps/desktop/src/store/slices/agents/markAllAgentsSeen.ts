import type { IsoDateTime, SessionId } from '@goodboy/types';
import { invokeAgentMarkViewed } from '../../../features/workflows/workflows';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import type { GetFn, SetFn } from './types';
import { agentHasUnread } from './agentHasUnread';
import { newestFinishedAtOf } from './newestFinishedAtOf';
import { seenReads } from './seenReads';

type Params = {
  readonly sessionId: SessionId;
  readonly seenUpTo?: IsoDateTime;
  readonly shown?: ReadonlyMap<string, IsoDateTime>;
};

type AgentParams = {
  readonly agentId: string;
};

export const markAllAgentsSeen = (set: SetFn, get: GetFn) => {
  return async ({ sessionId, seenUpTo, shown }: Params): Promise<void> => {
    const unreadAgents = (get().sessionPhaseRuns[sessionId] ?? []).filter((agent) =>
      agentHasUnread(agent, false),
    );
    const newest = seenUpTo ?? newestFinishedAtOf({ agents: unreadAgents });
    const upToOf = ({ agentId }: AgentParams): IsoDateTime | null =>
      shown === undefined ? newest : (shown.get(agentId) ?? null);
    const targets = unreadAgents.flatMap((agent) => {
      const upTo = upToOf({ agentId: agent.id });
      return upTo !== null && agent.lastFinishedAt != null && agent.lastFinishedAt <= upTo
        ? [{ agent, upTo }]
        : [];
    });
    if (targets.length === 0) {
      return;
    }

    const outcomes = await Promise.allSettled(
      targets.map(({ agent, upTo }) => invokeAgentMarkViewed(agent.id, upTo)),
    );
    const seen = new Map(
      targets
        .filter((_, index) => outcomes[index]?.status === 'fulfilled')
        .map(({ agent, upTo }) => [agent.id, upTo]),
    );
    if (seen.size > 0) {
      seenReads.cancel({ key: sessionId });
      set((state) => ({
        sessionPhaseRuns: {
          ...state.sessionPhaseRuns,
          [sessionId]: (state.sessionPhaseRuns[sessionId] ?? []).map((agent) => {
            const upTo = seen.get(agent.id);
            if (upTo === undefined || agent.lastFinishedAt == null || agent.lastFinishedAt > upTo) {
              return agent;
            }
            const { lastViewedAt } = agent;
            return {
              ...agent,
              lastViewedAt: lastViewedAt == null || lastViewedAt < upTo ? upTo : lastViewedAt,
            };
          }),
        },
      }));
      announceSessionFact({ kind: 'agent-seen', sessionId });
      void get().refreshUnreadWorkspaces();
    }

    const failure = outcomes.find(
      (outcome): outcome is PromiseRejectedResult => outcome.status === 'rejected',
    );
    if (failure !== undefined) {
      await get().refreshAgentsSeen({ sessionId });
      throw failure.reason;
    }
  };
};
