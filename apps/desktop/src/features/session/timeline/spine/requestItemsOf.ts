import type { OpenQuestion, TurnState } from '@goodboy/types';
import { brandId, type AgentId } from '@goodboy/types';
import { autoTreeWordOf } from '../../../auto/autoTreeWordOf';
import { isRunAskingOf } from '../../../auto/isRunAskingOf';
import { requestBoundariesOf } from '../../../auto/graph/requestBoundariesOf';
import { requestIndexOf } from '../../../auto/graph/requestIndexOf';
import { entryQuestionOf } from '../../work/entryQuestionOf';
import { groupedBy } from '../../work/groupedBy';
import { requestEntriesOf } from '../../work/requestEntriesOf';
import { runMoodOf } from '../../work/runMoodOf';
import type { KnownRequest } from '../../work/workResultsOf';
import type { LeadSpeech, WorkEntry } from '../../work/workTypes';
import type { TimelineAgentEntry } from '../buildTimelineGroups';
import type { SpineEvent, SpineRequest } from '../sessionSpineTypes';
import type { SpineContext, SpineLeadRun } from './spineContext';

type Params = {
  readonly entry: TimelineAgentEntry;
  readonly lead: SpineLeadRun;
  readonly speech: LeadSpeech | undefined;
  readonly known: ReadonlyArray<KnownRequest>;
  readonly laneEvents: ReadonlyArray<SpineEvent>;
  readonly turnByAgentId: ReadonlyMap<string, TurnState>;
  readonly openQuestions: ReadonlyArray<OpenQuestion>;
  readonly questionByAgentId: ReadonlyMap<AgentId, OpenQuestion>;
  readonly isEnded: boolean;
  readonly unreadAgentIds: ReadonlySet<string>;
  readonly context: SpineContext;
};

type WorkParams = {
  readonly work: WorkEntry;
  readonly question: string | null;
  readonly extras: ReadonlyArray<SpineEvent>;
};

type EventParams = {
  readonly event: SpineEvent;
};

const isPush = ({ event }: EventParams): boolean =>
  event.open?.kind === 'entry' &&
  event.open.entry.kind === 'event' &&
  event.open.entry.event.kind === 'history_pushed';

const NOT_READ: LeadSpeech = {
  texts: [],
  readMs: [],
  fromMs: null,
  missing: 'reading',
};

const requestTextOf = ({ work, question, extras }: WorkParams): string =>
  [
    work.request ?? '',
    question ?? '',
    work.answer?.written ?? '',
    ...work.results.requests.map(({ label }) => label),
    ...work.results.reports.map(({ title }) => title),
    ...work.rows.map(({ row }) => `${row.noun} ${row.number} ${row.title} ${row.stateWord}`),
    ...extras.flatMap(({ text, details }) => [text, ...details]),
  ].join('\n');

export const requestItemsOf = ({
  entry,
  lead,
  speech = NOT_READ,
  known,
  laneEvents,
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
  const extrasByIndex = groupedBy({
    items: laneEvents,
    keyOf: ({ item }) => requestIndexOf({ boundaries, at: item.atMs }),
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
      agentIds: [brandId<AgentId>({ value: rootAgentId }), ...agentIds],
      mountIds: [...new Set(own.length === 0 ? allMountIds : own)],
      text: requestTextOf({ work, question, extras }),
    };
  });
};
