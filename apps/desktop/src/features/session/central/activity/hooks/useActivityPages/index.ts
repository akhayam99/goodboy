import { useMemo } from 'react';
import type { Agent, AgentId, Session } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, useSessionOpenQuestions } from '../../../../../../store';
import { agentPlace } from '../../../../../../store/slices/navigation/place';
import { agentEventsOf } from '../../../../../auto/graph/agentEventsOf';
import { groupedBy } from '../../../../work/groupedBy';
import { questionsByAgentOf } from '../../../../work/questionsByAgentOf';
import { runFoldKeys } from '../../../../components/LeadPage/RunGraph/runFoldKeys';
import type { RunPage } from '../../../../components/LeadPage/RunGraph/runPageTypes';
import type { RunFoldsApi } from '../../../../components/LeadPage/RunGraph/useRunFolds';
import { usualModelOf } from '../../../../components/LeadPage/RunGraph/usualModelOf';
import type { SpineItem, SpineRequest } from '../../../../timeline/sessionSpineTypes';

type ShowRowParams = {
  readonly itemId: string;
  readonly rowKey: string;
};

type Params = {
  readonly session: Session;
  readonly items: ReadonlyArray<SpineItem>;
  readonly storyKey: string | null;
  readonly folds: RunFoldsApi;
  readonly settledKeys: ReadonlySet<string>;
  readonly hitKey: string | null;
  readonly onShowRow: (params: ShowRowParams) => void;
};

type PageParams = {
  readonly request: SpineRequest;
};

type LeadFacts = Pick<
  RunPage,
  | 'scope'
  | 'lead'
  | 'view'
  | 'graph'
  | 'events'
  | 'delegationById'
  | 'unansweredByAgentId'
  | 'usualModel'
  | 'onShowChat'
>;

export const useActivityPages = ({
  session,
  items,
  storyKey,
  folds,
  settledKeys,
  hitKey,
  onShowRow,
}: Params): ((params: PageParams) => RunPage) => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[session.id] ?? EMPTY_ARRAY);
  const questions = useSessionOpenQuestions(session.id);
  const factsByRunId = useMemo(() => {
    const facts = new Map<string, LeadFacts>();
    for (const item of items) {
      if (item.kind !== 'request' || facts.has(item.lead.runId)) {
        continue;
      }
      const { runId, view, graph } = item.lead;
      const lead = item.entry.agent;
      facts.set(runId, {
        scope: `${runId}/`,
        lead,
        view,
        graph,
        events: agentEventsOf({ view, graph }),
        delegationById: new Map(view.delegations.map((delegation) => [delegation.id, delegation])),
        usualModel: usualModelOf({ rows: graph.rows }),
        unansweredByAgentId: groupedBy({
          items: view.unanswered ?? EMPTY_ARRAY,
          keyOf: ({ item }) => item.agentId,
        }),
        onShowChat: () =>
          useAppStore
            .getState()
            .navigate({ to: agentPlace({ sessionId: session.id, agentId: lead.id }) }),
      });
    }
    return facts;
  }, [items, session.id]);
  const shared = useMemo(
    () => ({
      session,
      agentById: new Map<AgentId, Agent>(agents.map((agent) => [agent.id, agent])),
      questionByAgentId: questionsByAgentOf({ questions }),
      firstAskerId: null,
      leadPhrase: null,
      storyKey,
      hitKey,
      settledKeys,
      folds,
    }),
    [agents, folds, hitKey, questions, session, settledKeys, storyKey],
  );
  const pages = useMemo(
    () =>
      new Map(
        [...factsByRunId].map(([runId, facts]): readonly [string, RunPage] => [
          runId,
          {
            ...shared,
            ...facts,
            onShowRow: ({ rowKey }) => {
              const row = facts.graph.rowByKey.get(rowKey);
              if (row !== undefined) {
                const { scope } = facts;
                const itemId = runFoldKeys.entry({ scope, index: row.requestIndex });
                onShowRow({ itemId, rowKey });
              }
            },
          },
        ]),
      ),
    [factsByRunId, onShowRow, shared],
  );
  return ({ request }) => {
    const page = pages.get(request.lead.runId);
    if (page === undefined) {
      throw new Error(`the run ${request.lead.runId} has no page`);
    }
    return page;
  };
};
