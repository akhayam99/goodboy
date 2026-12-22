import type { Agent, AgentId, OpenQuestion, SessionProjectMount, TurnState } from '@goodboy/types';
import type { AutoRowFacts } from '../../auto/autoRowFacts';
import { runGraphOf } from '../../auto/graph/runGraphOf';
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
  TimelineQuestionEntry,
  TimelineTopLevelEntry,
} from './buildTimelineGroups';
import type { ResolveActivityFacts } from './resolveActivity';
import type { SpineEvent, SpineFact, SpineItem, SpineRun, SpineTone } from './sessionSpineTypes';
import { decisionsOf } from './spine/decisionsOf';
import { factOf } from './spine/factOf';
import { historyOf } from './spine/historyOf';
import { leadRunOf } from './spine/leadRunOf';
import { plainRunOf } from './spine/plainRunOf';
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
  readonly unreadAgentIds: ReadonlySet<string>;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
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

type ToneParams = {
  readonly state: string;
};

const AGENT_PREFIX = 'agent:';

const treeOf = ({ entry }: TreeParams): ReadonlyArray<TimelineAgentEntry> => [
  entry,
  ...entry.children.flatMap((child) => treeOf({ entry: child })),
];

const toneOfState = ({ state }: ToneParams): SpineTone => {
  if (state === 'done') {
    return 'ok';
  }
  if (state === 'failed' || state === 'timedOut' || state === 'refused') {
    return 'bad';
  }
  if (state === 'needsYou' || state === 'needsApproval' || state === 'stopped') {
    return 'warn';
  }
  return 'neutral';
};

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
  now,
  gitlabHosts,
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
  const questionsByRun = new Map<string, Array<TimelineQuestionEntry>>();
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
      if (runId !== null) {
        questionsByRun.set(runId, [...(questionsByRun.get(runId) ?? []), entry]);
        continue;
      }
      if (entry.questions.some((question) => question.status === 'open')) {
        continue;
      }
      facts.push(factOf({ entry, context }));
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
  const runs: Array<SpineRun> = agentEntries.map((entry) => {
    const rowState = rowStateOf({
      entry,
      turn: turnByAgentId.get(entry.agent.id) ?? null,
      resolveFacts: resolveFactsByAgentId.get(entry.agent.id),
      jobFacts: jobFactsByAgentId.get(entry.agent.id),
      autoFacts: autoFactsByAgentId.get(entry.agent.id),
      isEnded: endedAgentIds.has(entry.agent.id),
    });
    const runState = spineStateOfRow({
      row: rowState,
      isCompleted: entry.agent.status === 'completed',
    });
    const extraEvents: ReadonlyArray<SpineEvent> = [
      ...(decisions.laneEventsByRunId.get(entry.id) ?? []),
      ...(history.laneEventsByRunId.get(entry.id) ?? []),
    ];
    const lead = leadByRunId.get(entry.id);
    const questions = questionsByRun.get(entry.id) ?? [];
    if (lead !== undefined) {
      return leadRunOf({
        entry,
        lead,
        runState,
        extraEvents,
        questions,
        spendUsd: spendByAgentId.get(entry.agent.id) ?? null,
        isUnread: [entry.agent.id, ...lead.graph.rowKeyByAgentId.keys()].some((id) =>
          unreadAgentIds.has(id),
        ),
        context,
      });
    }
    const isJob =
      jobFactsByAgentId.has(entry.agent.id) ||
      resolveFactsByAgentId.has(entry.agent.id) ||
      entry.agentKind === 'rewriter' ||
      entry.agentKind === 'scribe';
    return plainRunOf({
      entry,
      runKind: isJob ? 'job' : 'agent',
      runState,
      title: titleOfRow({ row: rowState }),
      outputs: outputsByRun.get(entry.id) ?? [],
      questions,
      extraEvents,
      childStateOf: ({ entry: child }) => {
        const childRow = rowStateOf({
          entry: child,
          turn: turnByAgentId.get(child.agent.id) ?? null,
          resolveFacts: resolveFactsByAgentId.get(child.agent.id),
          jobFacts: jobFactsByAgentId.get(child.agent.id),
          autoFacts: autoFactsByAgentId.get(child.agent.id),
          isEnded: endedAgentIds.has(child.agent.id),
        });
        const childState = spineStateOfRow({
          row: childRow,
          isCompleted: child.agent.status === 'completed',
        });
        return { word: childState.word, tone: toneOfState({ state: childState.state }) };
      },
      isUnread: unreadAgentIds.has(entry.agent.id),
      context,
    });
  });
  const top = [...runs, ...facts].sort((first, second) =>
    second.atMs === first.atMs ? first.id.localeCompare(second.id) : second.atMs - first.atMs,
  );
  return spineDayRulesOf({ items: top, now });
};
