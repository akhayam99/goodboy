import type { Agent, AgentId, OpenQuestion, SessionProjectMount, TurnState } from '@goodboy/types';
import type { AutoRowFacts } from '../../auto/autoRowFacts';
import { runGraphOf } from '../../auto/graph/runGraphOf';
import type { AgentRouting } from '../../../store/slices/turn/agentRouting/agentRoutingOf';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import type { JobActivityFacts } from '../../../store/slices/history/jobFactsByAgentId';
import type { RowState } from '../../workTreeModel/rowState';
import { agentRowStateOf, rowStateOfAgentRow } from './rowStatesOf';
import type {
  TimelineAgentEntry,
  TimelineArtifactEntry,
  TimelineEventEntry,
  TimelineLearningEntry,
  TimelinePlanEntry,
  TimelineTopLevelEntry,
} from './buildTimelineGroups';
import type { ResolveActivityFacts } from './resolveActivity';
import type { KnownRequest } from '../work/workResultsOf';
import type { LeadSpeech } from '../work/workTypes';
import type { SpineEvent, SpineFact, SpineItem, SpineRequest, SpineRun } from './sessionSpineTypes';
import { questionsByAgentOf } from '../work/questionsByAgentOf';
import { answerEventOf } from './spine/answerEventOf';
import { decisionsOf } from './spine/decisionsOf';
import { factOf } from './spine/factOf';
import { historyOf } from './spine/historyOf';
import { plainRunOf } from './spine/plainRunOf';
import { outputEventOf } from './spine/outputEventOf';
import { requestItemsOf } from './spine/requestItemsOf';
import { withoutToldFactsOf } from './spine/withoutToldFactsOf';
import type { SpineContext, SpineLeadRun } from './spine/spineContext';
import { spineDayRulesOf } from './spine/spineDayRulesOf';
import { spineStateOfRow } from './spine/spineStateOfRow';

type Params = {
  readonly entries: ReadonlyArray<TimelineTopLevelEntry>;
  readonly autoViews: ReadonlyArray<AutoTreeView>;
  readonly agents: ReadonlyArray<Agent>;
  readonly turnByAgentId: ReadonlyMap<string, TurnState>;
  readonly openQuestions: ReadonlyArray<OpenQuestion>;
  readonly spendByAgentId: ReadonlyMap<AgentId, number>;
  readonly resolveFactsByAgentId: ReadonlyMap<string, ResolveActivityFacts>;
  readonly jobFactsByAgentId: ReadonlyMap<string, JobActivityFacts>;
  readonly autoFactsByAgentId: ReadonlyMap<string, AutoRowFacts>;
  readonly endedAgentIds: ReadonlySet<string>;
  readonly routingByAgentId?: ReadonlyMap<AgentId, AgentRouting>;
  readonly unreadAgentIds: ReadonlySet<string>;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly speechByLeadId: ReadonlyMap<string, LeadSpeech>;
  readonly known: ReadonlyArray<KnownRequest>;
  readonly now: number;
  readonly gitlabHosts?: ReadonlyArray<string>;
};

type TreeParams = {
  readonly entry: TimelineAgentEntry;
};

type LaneRunParams = {
  readonly entry: TimelineTopLevelEntry;
  readonly context: SpineContext;
  readonly runIds: ReadonlySet<string>;
};

const AGENT_PREFIX = 'agent:';

const treeOf = ({ entry }: TreeParams): ReadonlyArray<TimelineAgentEntry> => [
  entry,
  ...entry.children.flatMap((child) => treeOf({ entry: child })),
];

type RunIdOfEntryIdParams = {
  readonly id: string;
  readonly context: SpineContext;
  readonly runIds: ReadonlySet<string>;
};

const runIdOfEntryId = ({ id, context, runIds }: RunIdOfEntryIdParams): string | null => {
  if (runIds.has(id)) {
    return id;
  }
  if (!id.startsWith(AGENT_PREFIX)) {
    return null;
  }
  return context.runIdByAgentId.get(id.slice(AGENT_PREFIX.length)) ?? null;
};

const laneRunOf = ({ entry, context, runIds }: LaneRunParams): string | null => {
  if (entry.kind === 'question') {
    if (entry.lane !== null) {
      return runIdOfEntryId({ id: entry.lane.rootEntryId, context, runIds });
    }
    const askerId = entry.questions.find(
      (question) => question.createdByAgentId !== undefined,
    )?.createdByAgentId;
    return askerId === undefined ? null : (context.runIdByAgentId.get(askerId) ?? null);
  }
  if (entry.kind === 'plan' || entry.kind === 'artifact' || entry.kind === 'learning') {
    const id = entry.lane?.rootEntryId ?? entry.launchEntryId;
    return id === undefined ? null : runIdOfEntryId({ id, context, runIds });
  }
  return null;
};

type LaneParams = {
  readonly id: string;
};

type RowStateOfParams = {
  readonly entry: TimelineAgentEntry;
  readonly turn: TurnState | null;
  readonly resolveFacts: ResolveActivityFacts | undefined;
  readonly jobFacts: JobActivityFacts | undefined;
  readonly autoFacts: AutoRowFacts | undefined;
  readonly isEnded: boolean;
};

const rowStateOf = ({
  entry,
  turn,
  resolveFacts,
  jobFacts,
  autoFacts,
  isEnded,
}: RowStateOfParams): RowState =>
  rowStateOfAgentRow({
    resolved: agentRowStateOf({ entry, turn, isEnded }),
    reviewFacts: resolveFacts,
    jobFacts,
    autoFacts,
    isSkippedUnderClosed: false,
  });

type TitleOfRowParams = {
  readonly row: RowState;
};

const titleOfRow = ({ row }: TitleOfRowParams): string | null => {
  const reason = row.reason;
  if (reason?.kind === 'job') {
    return reason.title;
  }
  return reason?.kind === 'review' ? (reason.runTitle ?? null) : null;
};

export const sessionSpineOf = ({
  entries,
  autoViews,
  agents,
  turnByAgentId,
  openQuestions,
  spendByAgentId,
  resolveFactsByAgentId,
  jobFactsByAgentId,
  autoFactsByAgentId,
  endedAgentIds,
  unreadAgentIds,
  mounts,
  speechByLeadId,
  known,
  now,
  gitlabHosts,
  routingByAgentId,
}: Params): ReadonlyArray<SpineItem> => {
  const agentEntries = entries.filter(
    (entry): entry is TimelineAgentEntry => entry.kind === 'agent',
  );
  const entryById = new Map(agentEntries.map((entry) => [entry.agent.id, entry]));
  const leadByRunId = new Map<string, SpineLeadRun>();
  const runIdByAgentId = new Map<string, string>();
  const nameByAgentId = new Map<string, string>();
  const kindByAgentId = new Map<string, string>();
  const mountIdByAgentId = new Map<string, string>();
  for (const agent of agents) {
    if (agent.mountId !== undefined) {
      mountIdByAgentId.set(agent.id, agent.mountId);
    }
  }
  const turnRecord: Record<AgentId, TurnState | undefined> = Object.fromEntries(turnByAgentId);
  const questionRecord: Record<AgentId, ReadonlyArray<OpenQuestion> | undefined> = {};
  for (const question of openQuestions) {
    const id = question.createdByAgentId;
    if (id !== undefined) {
      questionRecord[id] = [...(questionRecord[id] ?? []), question];
    }
  }
  const endedIds: ReadonlySet<AgentId> = new Set(
    agents.flatMap(({ id }) => (endedAgentIds.has(id) ? [id] : [])),
  );
  for (const view of autoViews) {
    const entry = entryById.get(view.tree.rootAgentId);
    if (entry === undefined) {
      continue;
    }
    const graph = runGraphOf({
      view,
      agents,
      turnByAgentId: turnRecord,
      openQuestionsByAgentId: questionRecord,
      spendByAgentId,
      endedAgentIds: endedIds,
      ...(routingByAgentId === undefined ? {} : { routingByAgentId }),
      ...(gitlabHosts === undefined ? {} : { gitlabHosts }),
    });
    leadByRunId.set(entry.id, { runId: entry.id, view, graph });
    runIdByAgentId.set(view.tree.rootAgentId, entry.id);
    for (const agentId of graph.rowKeyByAgentId.keys()) {
      runIdByAgentId.set(agentId, entry.id);
    }
  }
  for (const entry of agentEntries) {
    for (const node of treeOf({ entry })) {
      nameByAgentId.set(node.agent.id, node.agent.name);
      kindByAgentId.set(node.agent.id, node.agentKind);
      if (!leadByRunId.has(entry.id)) {
        runIdByAgentId.set(node.agent.id, entry.id);
      }
    }
  }
  const context: SpineContext = {
    runIdByAgentId,
    mountIdByAgentId,
    nameByAgentId,
    kindByAgentId,
    leadByRunId,
    mounts,
  };
  const runIds = new Set(agentEntries.map((entry) => entry.id));
  const eventEntries = entries.filter(
    (entry): entry is TimelineEventEntry => entry.kind === 'event',
  );
  const decisions = decisionsOf({
    entries: eventEntries.filter((entry) => entry.event.kind === 'decisions_changed'),
    context,
  });
  const history = historyOf({
    entries: eventEntries.filter((entry) => entry.event.kind.startsWith('history_')),
    events: eventEntries.map((entry) => entry.event),
    context,
  });
  const answersByRun = new Map<string, Array<SpineEvent>>();
  const outputsByRun = new Map<
    string,
    Array<TimelinePlanEntry | TimelineArtifactEntry | TimelineLearningEntry>
  >();
  const facts: Array<SpineFact> = [...decisions.facts, ...history.facts];
  for (const entry of entries) {
    if (entry.kind === 'agent') {
      continue;
    }
    if (entry.kind === 'event') {
      if (entry.event.kind !== 'decisions_changed' && !entry.event.kind.startsWith('history_')) {
        facts.push(factOf({ entry, context }));
      }
      continue;
    }
    const runId = laneRunOf({ entry, context, runIds });
    if (entry.kind === 'question') {
      if (entry.questions.some((question) => question.status === 'open')) {
        continue;
      }
      if (runId === null) {
        facts.push(factOf({ entry, context }));
        continue;
      }
      answersByRun.set(runId, [
        ...(answersByRun.get(runId) ?? []),
        answerEventOf({ runId, entry }),
      ]);
      continue;
    }
    if (entry.kind === 'plan' || entry.kind === 'artifact' || entry.kind === 'learning') {
      const isCovered =
        runId !== null &&
        leadByRunId.has(runId) &&
        (entry.kind === 'plan' || (entry.kind === 'artifact' && entry.artifact.kind === 'report'));
      if (isCovered) {
        continue;
      }
      if (runId !== null) {
        outputsByRun.set(runId, [...(outputsByRun.get(runId) ?? []), entry]);
        continue;
      }
    }
    facts.push(factOf({ entry, context }));
  }
  const laneEventsOf = ({ id }: LaneParams) => [
    ...(decisions.laneEventsByRunId.get(id) ?? []),
    ...(history.laneEventsByRunId.get(id) ?? []),
    ...(answersByRun.get(id) ?? []),
  ];
  const questionByAgentId = questionsByAgentOf({ questions: openQuestions });
  const requests: Array<SpineRequest> = [];
  const runs: Array<SpineRun> = [];
  for (const entry of agentEntries) {
    const lead = leadByRunId.get(entry.id);
    if (lead !== undefined) {
      requests.push(
        ...requestItemsOf({
          entry,
          lead,
          speech: speechByLeadId.get(entry.agent.id),
          known,
          laneEvents: [
            ...laneEventsOf({ id: entry.id }),
            ...(outputsByRun.get(entry.id) ?? []).map((output) =>
              outputEventOf({ runId: entry.id, output }),
            ),
          ],
          turnByAgentId,
          openQuestions,
          questionByAgentId,
          isEnded: endedAgentIds.has(entry.agent.id),
          unreadAgentIds,
          context,
        }),
      );
      continue;
    }
    const rowState = rowStateOf({
      entry,
      turn: turnByAgentId.get(entry.agent.id) ?? null,
      resolveFacts: resolveFactsByAgentId.get(entry.agent.id),
      jobFacts: jobFactsByAgentId.get(entry.agent.id),
      autoFacts: autoFactsByAgentId.get(entry.agent.id),
      isEnded: endedAgentIds.has(entry.agent.id),
    });
    const isJob =
      jobFactsByAgentId.has(entry.agent.id) ||
      resolveFactsByAgentId.has(entry.agent.id) ||
      entry.agentKind === 'rewriter' ||
      entry.agentKind === 'scribe';
    runs.push(
      plainRunOf({
        entry,
        runKind: isJob ? 'job' : 'agent',
        runState: spineStateOfRow({
          row: rowState,
          isCompleted: entry.agent.status === 'completed',
        }),
        title: titleOfRow({ row: rowState }),
        questionByAgentId,
        outputs: outputsByRun.get(entry.id) ?? [],
        extraEvents: laneEventsOf({ id: entry.id }),
        childStateOf: ({ entry: child }) => {
          const childRow = rowStateOf({
            entry: child,
            turn: turnByAgentId.get(child.agent.id) ?? null,
            resolveFacts: resolveFactsByAgentId.get(child.agent.id),
            jobFacts: jobFactsByAgentId.get(child.agent.id),
            autoFacts: autoFactsByAgentId.get(child.agent.id),
            isEnded: endedAgentIds.has(child.agent.id),
          });
          return {
            word: spineStateOfRow({
              row: childRow,
              isCompleted: child.agent.status === 'completed',
            }).word,
          };
        },
        isUnread: treeOf({ entry }).some(({ agent }) => unreadAgentIds.has(agent.id)),
        context,
      }),
    );
  }
  const shownFacts = withoutToldFactsOf({ facts, requests });
  const top = [...requests, ...runs, ...shownFacts].sort((first, second) =>
    second.atMs === first.atMs ? first.id.localeCompare(second.id) : second.atMs - first.atMs,
  );
  return spineDayRulesOf({ items: top, now });
};
