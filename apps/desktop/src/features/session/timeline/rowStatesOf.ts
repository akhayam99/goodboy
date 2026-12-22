import type { OpenQuestion, TurnState } from '@goodboy/types';
import { isQuestionDelegate } from '../../context/questionDelegate';
import { agentStateOf } from '../../workTreeModel/agentStateOf';
import { DONE_ROW_STATE, type RowState } from '../../workTreeModel/rowState';
import type { CiFixStage } from '../../branch/checks/ciFixStages';
import type { JobActivityFacts } from '../../../store/slices/history/jobFactsByAgentId';
import type { AutoRowFacts } from '../../auto/autoRowFacts';
import type {
  TimelineAgentEntry,
  TimelineQuestionEntry,
  TimelineTopLevelEntry,
} from './buildTimelineGroups';
import { jobRowState } from './jobActivity';
import { resolverRowState, type ResolveActivityFacts } from './resolveActivity';
import { laneRootOf } from './laneFacts';
import { isEmptyDecisionDiff } from './sessionEventPresentation';
import { isSubagentAttention, type SubagentFact } from './subagentSummary';

export type EntryRowState = {
  readonly id: string;
  readonly at: string | null;
  readonly entry: TimelineTopLevelEntry;
  readonly rowState: RowState;
  readonly hasSubagentAttention?: true;
  readonly ciStages?: ReadonlyArray<CiFixStage>;
};

const SKIPPED_UNDER_CLOSED: RowState = { phase: 'skipped', reason: { kind: 'skipped' }, ask: null };

const NO_QUESTION_ROWS: ReadonlySet<string> = new Set();
const NO_RESOLVE_FACTS: ReadonlyMap<string, ResolveActivityFacts> = new Map();
const NO_JOB_FACTS: ReadonlyMap<string, JobActivityFacts> = new Map();
const NO_AUTO_FACTS: ReadonlyMap<string, AutoRowFacts> = new Map();
const NO_TURNS: ReadonlyMap<string, TurnState> = new Map();
const NO_ENDED: ReadonlySet<string> = new Set();
const NO_OPEN_QUESTIONS: ReadonlyArray<OpenQuestion> = [];

type AgentRowStateParams = {
  readonly entry: TimelineAgentEntry;
  readonly questionRowIds?: ReadonlySet<string>;
  readonly turn?: TurnState | null;
  readonly isEnded?: boolean;
};

export const agentRowStateOf = ({
  entry,
  questionRowIds = NO_QUESTION_ROWS,
  turn = null,
  isEnded = false,
}: AgentRowStateParams): RowState => {
  const state = agentStateOf({
    agent: entry.agent,
    turn,
    openQuestions: isQuestionDelegate({ agent: entry.agent })
      ? NO_OPEN_QUESTIONS
      : entry.openQuestions,
    isMissingArtifact: entry.isMissingArtifact,
    isEnded,
  }).row;
  const isAskedOnItsQuestionRow =
    state.ask?.kind === 'answer' &&
    entry.openQuestions.every((question) => questionRowIds.has(question.id));
  if (isAskedOnItsQuestionRow) {
    return { ...state, ask: null };
  }
  return state;
};

type AgentRowParams = {
  readonly resolved: RowState;
  readonly reviewFacts: ResolveActivityFacts | undefined;
  readonly jobFacts: JobActivityFacts | undefined;
  readonly autoFacts: AutoRowFacts | undefined;
  readonly isSkippedUnderClosed: boolean;
};

export const rowStateOfAgentRow = ({
  resolved,
  reviewFacts,
  jobFacts,
  autoFacts,
  isSkippedUnderClosed,
}: AgentRowParams): RowState => {
  if (reviewFacts !== undefined && resolved.phase !== 'closed') {
    return resolverRowState({ facts: reviewFacts });
  }
  if (jobFacts !== undefined && resolved.phase !== 'closed') {
    return jobRowState({ facts: jobFacts, resolved });
  }
  if (autoFacts !== undefined && resolved.phase !== 'closed') {
    return {
      phase: autoFacts.phase,
      reason: { kind: 'auto', word: autoFacts.word, short: autoFacts.short },
      ask: resolved.ask?.kind === 'answer' ? resolved.ask : null,
    };
  }
  return isSkippedUnderClosed ? SKIPPED_UNDER_CLOSED : resolved;
};

type QuestionRowParams = {
  readonly entry: TimelineQuestionEntry;
};

const questionRowStateOf = ({ entry }: QuestionRowParams): RowState =>
  entry.questions.every((question) => question.status === 'open')
    ? {
        phase: 'waiting',
        reason: { kind: 'openQuestions' },
        ask: { kind: 'answer', question: entry.questions[0] ?? null },
      }
    : DONE_ROW_STATE;

type FactsContext = {
  readonly questionRowIds: ReadonlySet<string>;
  readonly resolveFactsByAgentId: ReadonlyMap<string, ResolveActivityFacts>;
  readonly jobFactsByAgentId: ReadonlyMap<string, JobActivityFacts>;
  readonly autoFactsByAgentId: ReadonlyMap<string, AutoRowFacts>;
  readonly turnByAgentId: ReadonlyMap<string, TurnState>;
  readonly endedAgentIds: ReadonlySet<string>;
};

type EntryStateParams = {
  readonly entry: TimelineAgentEntry;
  readonly isParentClosed: boolean;
  readonly context: FactsContext;
};

const entryRowStateOf = ({
  entry,
  isParentClosed,
  context,
}: EntryStateParams): { readonly rowState: RowState; readonly isSkippedUnderClosed: boolean } => {
  const resolved = agentRowStateOf({
    entry,
    questionRowIds: context.questionRowIds,
    turn: context.turnByAgentId.get(entry.agent.id) ?? null,
    isEnded: context.endedAgentIds.has(entry.agent.id),
  });
  const isSkippedUnderClosed = isParentClosed && resolved.phase === 'queued';
  return {
    rowState: rowStateOfAgentRow({
      resolved,
      reviewFacts: context.resolveFactsByAgentId.get(entry.agent.id),
      jobFacts: context.jobFactsByAgentId.get(entry.agent.id),
      autoFacts: context.autoFactsByAgentId.get(entry.agent.id),
      isSkippedUnderClosed,
    }),
    isSkippedUnderClosed,
  };
};

type Draft = {
  readonly row: EntryRowState;
  readonly sortOrdinal: number;
  readonly isGrouped: boolean;
};

type AgentDraftsParams = {
  readonly entry: TimelineAgentEntry;
  readonly isParentClosed: boolean;
  readonly isGrouped: boolean;
  readonly context: FactsContext;
};

const agentDraftsOf = ({
  entry,
  isParentClosed,
  isGrouped,
  context,
}: AgentDraftsParams): ReadonlyArray<Draft> => {
  const { rowState, isSkippedUnderClosed } = entryRowStateOf({ entry, isParentClosed, context });
  const isChildParentClosed = rowState.phase === 'closed' || isSkippedUnderClosed;
  const nested = entry.children.flatMap((child) =>
    agentDraftsOf({
      entry: child,
      isParentClosed: isChildParentClosed,
      isGrouped: true,
      context,
    }),
  );
  const facts: ReadonlyArray<SubagentFact> = entry.children.map((child) => ({
    agentId: child.agent.id,
    state: entryRowStateOf({ entry: child, isParentClosed: isChildParentClosed, context }).rowState,
    isAsking: child.openQuestions.length > 0 && !isQuestionDelegate({ agent: child.agent }),
  }));
  const ciStages = context.jobFactsByAgentId.get(entry.agent.id)?.stages;
  return [
    ...nested,
    {
      row: {
        id: entry.id,
        at: entry.at,
        entry,
        rowState,
        ...(facts.some((fact) => isSubagentAttention({ fact }))
          ? { hasSubagentAttention: true }
          : {}),
        ...(ciStages === undefined ? {} : { ciStages }),
      },
      sortOrdinal: entry.ordinal,
      isGrouped,
    },
  ];
};

type EntryDraftsParams = {
  readonly entry: TimelineTopLevelEntry;
  readonly chainRootIds: ReadonlySet<string>;
  readonly shouldShowQuestions: boolean;
  readonly context: FactsContext;
};

const entryDraftsOf = ({
  entry,
  chainRootIds,
  shouldShowQuestions,
  context,
}: EntryDraftsParams): ReadonlyArray<Draft> => {
  if (entry.kind === 'agent') {
    return agentDraftsOf({ entry, isParentClosed: false, isGrouped: false, context });
  }
  if (
    (entry.kind === 'plan' || entry.kind === 'artifact' || entry.kind === 'learning') &&
    entry.launchEntryId !== undefined
  ) {
    return [];
  }
  const laneRoot = laneRootOf({ entry });
  if (laneRoot !== null && !chainRootIds.has(laneRoot)) {
    return [];
  }
  if (
    entry.kind === 'event' &&
    entry.event.kind === 'decisions_changed' &&
    isEmptyDecisionDiff({ payload: entry.event.payload })
  ) {
    return [];
  }
  if (entry.kind === 'question' && !shouldShowQuestions) {
    return [];
  }
  return [
    {
      row: {
        id: entry.id,
        at: entry.at,
        entry,
        rowState: entry.kind === 'question' ? questionRowStateOf({ entry }) : DONE_ROW_STATE,
      },
      sortOrdinal: 0,
      isGrouped: laneRoot !== null,
    },
  ];
};

type ComparisonParams = {
  readonly first: Draft;
  readonly second: Draft;
};

const compareNewestFirst = ({ first, second }: ComparisonParams): number => {
  const firstAt = first.row.at;
  const secondAt = second.row.at;
  if (firstAt != null && secondAt != null && firstAt !== secondAt) {
    return secondAt.localeCompare(firstAt);
  }
  if (firstAt == null && secondAt != null) {
    return -1;
  }
  if (firstAt != null && secondAt == null) {
    return 1;
  }
  const byOrdinal = second.sortOrdinal - first.sortOrdinal;
  return byOrdinal === 0 ? first.row.id.localeCompare(second.row.id) : byOrdinal;
};

type StoppedKey = { readonly branch: string | null; readonly origin: string | null };

type DraftParams = {
  readonly draft: Draft;
};

const stoppedKeyOf = ({ draft }: DraftParams): StoppedKey | null => {
  const { entry } = draft.row;
  if (draft.isGrouped || entry.kind !== 'event' || entry.event.kind !== 'history_stopped') {
    return null;
  }
  return {
    branch: entry.event.payload?.branch ?? null,
    origin: entry.event.payload?.origin ?? null,
  };
};

type DayParams = {
  readonly at: string | null;
};

const dayOf = ({ at }: DayParams): string | null =>
  at === null ? null : new Date(at).toDateString();

type DraftsParams = {
  readonly drafts: ReadonlyArray<Draft>;
};

const withoutRepeatedStops = ({ drafts }: DraftsParams): ReadonlyArray<Draft> => {
  const kept: Draft[] = [];
  let newestStop: { readonly key: StoppedKey; readonly day: string | null } | null = null;
  for (const draft of drafts) {
    const key = stoppedKeyOf({ draft });
    if (key === null) {
      newestStop = null;
      kept.push(draft);
      continue;
    }
    const day = dayOf({ at: draft.row.at });
    const isRepeat =
      newestStop !== null &&
      newestStop.key.branch === key.branch &&
      newestStop.key.origin === key.origin &&
      newestStop.day === day;
    if (isRepeat) {
      continue;
    }
    newestStop = { key, day };
    kept.push(draft);
  }
  return kept;
};

type Params = {
  readonly entries: ReadonlyArray<TimelineTopLevelEntry>;
  readonly resolveFactsByAgentId?: ReadonlyMap<string, ResolveActivityFacts>;
  readonly jobFactsByAgentId?: ReadonlyMap<string, JobActivityFacts>;
  readonly autoFactsByAgentId?: ReadonlyMap<string, AutoRowFacts>;
  readonly turnByAgentId?: ReadonlyMap<string, TurnState>;
  readonly endedAgentIds?: ReadonlySet<string>;
  readonly shouldShowQuestions?: boolean;
};

export const rowStatesOf = ({
  entries,
  resolveFactsByAgentId = NO_RESOLVE_FACTS,
  jobFactsByAgentId = NO_JOB_FACTS,
  autoFactsByAgentId = NO_AUTO_FACTS,
  turnByAgentId = NO_TURNS,
  endedAgentIds = NO_ENDED,
  shouldShowQuestions = true,
}: Params): ReadonlyArray<EntryRowState> => {
  const questionRowIds = shouldShowQuestions
    ? new Set(
        entries.flatMap((entry) =>
          entry.kind === 'question'
            ? entry.questions
                .filter((question) => question.status === 'open')
                .map((question) => question.id)
            : [],
        ),
      )
    : NO_QUESTION_ROWS;
  const context: FactsContext = {
    questionRowIds,
    resolveFactsByAgentId,
    jobFactsByAgentId,
    autoFactsByAgentId,
    turnByAgentId,
    endedAgentIds,
  };
  const chainRootIds = new Set(
    entries.flatMap((entry) => (entry.kind === 'agent' && entry.chain != null ? [entry.id] : [])),
  );
  const drafts = entries.flatMap((entry) =>
    entryDraftsOf({ entry, chainRootIds, shouldShowQuestions, context }),
  );
  const sorted = [...drafts].sort((first, second) => compareNewestFirst({ first, second }));
  return withoutRepeatedStops({ drafts: sorted }).map((draft) => draft.row);
};
