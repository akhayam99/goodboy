import type { AgentId, OpenQuestion, TurnState } from '@goodboy/types';
import { autoTreeWordOf } from '../../../auto/autoTreeWordOf';
import { isRunAskingOf } from '../../../auto/isRunAskingOf';
import type { AgentEvent } from '../../../auto/graph/agentEventTypes';
import { agentEventsOf } from '../../../auto/graph/agentEventsOf';
import { requestBoundariesOf } from '../../../auto/graph/requestBoundariesOf';
import { requestIndexOf } from '../../../auto/graph/requestIndexOf';
import { entryQuestionOf } from '../../work/entryQuestionOf';
import { entryTitleOf } from '../../work/entryTitleOf';
import { groupedBy } from '../../work/groupedBy';
import { requestEntriesOf } from '../../work/requestEntriesOf';
import { runMoodOf } from '../../work/runMoodOf';
import { workStateWordOf } from '../../work/workStateWordOf';
import type { KnownRequest } from '../../work/workResultsOf';
import type { LeadSpeech, WorkEntry } from '../../work/workTypes';
import type { TimelineAgentEntry } from '../buildTimelineGroups';
import type { SpineEvent, SpineRequest } from '../sessionSpineTypes';
import { finishesOf } from './finishesOf';
import { outputEventOf, type OutputEntry } from './outputEventOf';
import type { SpineContext, SpineLeadRun } from './spineContext';

type Params = {
  readonly entry: TimelineAgentEntry;
  readonly lead: SpineLeadRun;
  readonly speech: LeadSpeech | undefined;
  readonly known: ReadonlyArray<KnownRequest>;
  readonly laneEvents: ReadonlyArray<SpineEvent>;
  readonly outputs: ReadonlyArray<OutputEntry>;
  readonly turnByAgentId: ReadonlyMap<string, TurnState>;
  readonly openQuestions: ReadonlyArray<OpenQuestion>;
  readonly questionByAgentId: ReadonlyMap<AgentId, OpenQuestion>;
  readonly isEnded: boolean;
  readonly unreadAgentIds: ReadonlySet<string>;
  readonly context: SpineContext;
};

type WorkParams = {
  readonly happened: ReadonlyArray<AgentEvent>;
  readonly work: WorkEntry;
  readonly question: string | null;
  readonly extras: ReadonlyArray<SpineEvent>;
};

type EventParams = {
  readonly event: SpineEvent;
};

type OutputParams = {
  readonly output: OutputEntry;
};

const isPush = ({ event }: EventParams): boolean =>
  event.open?.kind === 'entry' &&
  event.open.entry.kind === 'event' &&
  event.open.entry.event.kind === 'history_pushed';

const artifactIdOf = ({ output }: OutputParams): string | null => {
  switch (output.kind) {
    case 'plan':
      return output.plan.id;
    case 'artifact':
      return output.artifact.id;
    case 'learning':
      return null;
    default: {
      const exhaustive: never = output;
      return exhaustive;
    }
  }
};

const NOT_READ: LeadSpeech = {
  texts: [],
  readMs: [],
  fromMs: null,
  missing: 'reading',
};

const wordsOfEvent = ({ parts }: Pick<AgentEvent, 'parts'>): string =>
  parts
    .map((part) => (part.kind === 'text' ? part.text : `${part.noun} ${part.number ?? ''}`))
    .join(' ');

const requestTextOf = ({ work, question, extras, happened }: WorkParams): string =>
  [
    entryTitleOf({ entry: work }),
    workStateWordOf({ state: work.state }).text,
    question ?? '',
    work.answer?.written ?? '',
    ...work.results.requests.map(({ label }) => label),
    ...work.results.artifacts.map(({ title }) => title),
    ...work.rows.map(({ row }) => `${row.noun} ${row.number} ${row.title} ${row.stateWord}`),
    ...happened.map(({ parts }) => wordsOfEvent({ parts })),
    ...extras.flatMap(({ text, details }) => [text, ...details]),
  ].join('\n');

export const requestItemsOf = ({
  entry,
  lead,
  speech = NOT_READ,
  known,
  laneEvents,
  outputs,
  turnByAgentId,
  openQuestions,
  questionByAgentId,
  isEnded,
  unreadAgentIds,
  context,
}: Params): ReadonlyArray<SpineRequest> => {
  const { runId, view, graph } = lead;
  const { rootAgentId } = view.tree;
  const word = autoTreeWordOf({
    view,
    rootTurn: turnByAgentId.get(rootAgentId) ?? null,
    isEnded,
    isRunAsking: isRunAskingOf({
      view,
      turnOf: ({ agentId }) => turnByAgentId.get(agentId),
      questions: openQuestions,
    }),
  });
  const works = requestEntriesOf({
    view,
    graph,
    speech,
    known,
    mood: runMoodOf({ state: word.state }),
  });
  const allMountIds = [rootAgentId, ...graph.rowKeyByAgentId.keys()].flatMap(
    (id) => context.mountIdByAgentId.get(id) ?? [],
  );
  const boundaries = requestBoundariesOf({ messages: view.requests });
  const toldIds = new Set<string>(
    works.flatMap(({ results }) => results.artifacts.map(({ id }) => id)),
  );
  const untold = outputs.flatMap((output) => {
    const id = artifactIdOf({ output });
    return id !== null && toldIds.has(id) ? [] : [outputEventOf({ runId, output })];
  });
  const happenedByIndex = groupedBy({
    items: agentEventsOf({ view, graph }),
    keyOf: ({ item }) =>
      (item.subjectKey === null ? undefined : graph.rowByKey.get(item.subjectKey))?.requestIndex ??
      item.requestIndex,
  });
  const indexByAgentId = new Map<string | null, number>(
    graph.rows.flatMap(({ agentId, requestIndex }) =>
      agentId === null ? [] : [[agentId, requestIndex]],
    ),
  );
  const extrasByIndex = groupedBy({
    items: [...laneEvents, ...untold],
    keyOf: ({ item }) =>
      indexByAgentId.get(item.ownerAgentId) ?? requestIndexOf({ boundaries, at: item.ownerAtMs }),
  });
  return works.map((work, index): SpineRequest => {
    const agentIds = work.rows.flatMap(({ row }) => row.agentId ?? []);
    const own = agentIds.flatMap((id) => context.mountIdByAgentId.get(id) ?? []);
    const isLast = index === works.length - 1;
    const extras = (extrasByIndex.get(index) ?? []).filter(
      (event) => !work.results.isPushed || !isPush({ event }),
    );
    const question = entryQuestionOf({ entry: work, leadId: rootAgentId, questionByAgentId });
    return {
      kind: 'request',
      id: `${runId}/${work.key}`,
      lead,
      leadAgentId: rootAgentId,
      entry,
      work,
      question,
      extras,
      atMs: work.atMs,
      isUnread:
        agentIds.some((id) => unreadAgentIds.has(id)) ||
        (isLast && unreadAgentIds.has(rootAgentId)),
      agentIds: [rootAgentId, ...agentIds],
      finishes: finishesOf({
        agentIds: isLast ? [rootAgentId, ...agentIds] : agentIds,
        context,
      }),
      mountIds: [...new Set(own.length === 0 ? allMountIds : own)],
      text: requestTextOf({
        work,
        question,
        extras,
        happened: happenedByIndex.get(work.index) ?? [],
      }),
    };
  });
};
