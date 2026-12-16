import { formatUsd } from '@goodboy/ui';
import { agentDisplayName } from '../../../../shared/utils/agentDisplayName';
import { firstLineOf } from '../../../../shared/utils/firstLineOf';
import { countNoun } from '../../../../shared/utils/countNoun';
import { agentEventsOf } from '../../../auto/graph/agentEventsOf';
import type { TimelineAgentEntry, TimelineQuestionEntry } from '../buildTimelineGroups';
import type { SpineEvent, SpineRun } from '../sessionSpineTypes';
import { foldedEventsOf } from './foldedEventsOf';
import { graphEventsOf } from './graphEventsOf';
import { laneQuestionsOf } from './laneQuestionsOf';
import { runOf } from './runOf';
import type { SpineContext, SpineLeadRun } from './spineContext';
import type { SpineRunState } from './spineStateOfRow';

type Params = {
  readonly entry: TimelineAgentEntry;
  readonly lead: SpineLeadRun;
  readonly runState: SpineRunState;
  readonly extraEvents: ReadonlyArray<SpineEvent>;
  readonly questions: ReadonlyArray<TimelineQuestionEntry>;
  readonly spendUsd: number | null;
  readonly isUnread: boolean;
  readonly context: SpineContext;
};

type TitleParams = {
  readonly ask: string | null;
  readonly fallback: string;
};

const TITLE_LIMIT = 64;

const runTitleOf = ({ ask, fallback }: TitleParams): string => {
  const line = ask === null ? null : firstLineOf({ text: ask });
  if (line === null) {
    return fallback;
  }
  const clean = line.replace(/\s+/g, ' ');
  return clean.length > TITLE_LIMIT ? `${clean.slice(0, TITLE_LIMIT)}...` : clean;
};

export const leadRunOf = ({
  entry,
  lead,
  runState,
  extraEvents,
  questions,
  spendUsd,
  isUnread,
  context,
}: Params): SpineRun => {
  const { runId, view, graph } = lead;
  const agentEvents = agentEventsOf({ view, graph });
  const fromGraph = graphEventsOf({
    runId,
    graph,
    events: agentEvents,
    mountIdByAgentId: context.mountIdByAgentId,
  });
  const withQuestions = laneQuestionsOf({
    runId,
    questions,
    events: [...fromGraph, ...extraEvents],
    context,
  });
  const askByRequestIndex = new Map<number, string>();
  for (const event of agentEvents) {
    if (event.detail?.kind === 'request') {
      askByRequestIndex.set(event.requestIndex, event.detail.text);
    }
  }
  const events = foldedEventsOf({
    runId,
    graph,
    events: withQuestions,
    rootAsk: view.rootAsk,
    askByRequestIndex,
    leadAgentId: view.tree.rootAgentId,
  });
  const agentIds = [view.tree.rootAgentId, ...graph.rowKeyByAgentId.keys()];
  const agentsText =
    graph.counts.agents === 0
      ? []
      : [
          countNoun({ count: graph.counts.agents, one: 'agent' }) +
            (graph.counts.refused > 0 ? `, ${graph.counts.refused} refused` : ''),
        ];
  return runOf({
    runId,
    runKind: 'lead',
    entry,
    runState,
    title: runTitleOf({
      ask: askByRequestIndex.get(0) ?? view.rootAsk,
      fallback: agentDisplayName({ name: entry.agent.name, kind: entry.agentKind }),
    }),
    meta: [
      'Lead',
      ...agentsText,
      ...(spendUsd === null || spendUsd <= 0 ? [] : [formatUsd(spendUsd)]),
    ],
    events,
    agentIds,
    mountIds: [...new Set(agentIds.flatMap((id) => context.mountIdByAgentId.get(id) ?? []))],
    isUnread,
  });
};
