import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { messageAuthorOf } from '../../../shared/utils/assistantPart/messageAuthorOf';
import { plainTextOf } from '../../auto/chat/plainTextOf';
import { requestBoundariesOf } from '../../auto/graph/requestBoundariesOf';
import type { RunGraph, RunGraphRow } from '../../auto/graph/runGraphTypes';
import { groupedBy } from './groupedBy';
import { isRepairedOf } from './isRepairedOf';
import { leadAnswersOf, type LeadAnswer } from './leadAnswersOf';
import { rowConditionOf, type RowCondition } from './rowConditionOf';
import { workAgentsOf } from './workAgentsOf';
import { workResultsOf, type KnownRequest } from './workResultsOf';
import { workPlanOf, workStepsOf, type WorkPlan } from './workStepsOf';
import type { LeadSpeech, WorkAgent, WorkEntry, WorkState } from './workTypes';

export type RunMood = 'live' | 'asking' | 'over' | 'stopped' | 'failed';

type Params = {
  readonly view: AutoTreeView;
  readonly graph: Pick<RunGraph, 'rows'>;
  readonly speech: LeadSpeech;
  readonly known: ReadonlyArray<KnownRequest>;
  readonly mood: RunMood;
};

type StateParams = {
  readonly rows: ReadonlyArray<WorkAgent>;
  readonly mood: RunMood;
  readonly isLast: boolean;
  readonly answer: LeadAnswer | undefined;
};

type LastMoodParams = {
  readonly rows: ReadonlyArray<RunGraphRow>;
  readonly lastIndex: number;
  readonly hasAnswer: boolean;
  readonly mood: RunMood;
};

const MOVING: ReadonlySet<RowCondition> = new Set(['needsYou', 'running', 'waiting']);

const lastMoodOf = ({ rows, lastIndex, hasAnswer, mood }: LastMoodParams): RunMood => {
  const conditions = rows.map((row) => rowConditionOf({ row }));
  const isAgentAsking = mood === 'asking' && conditions.includes('needsYou');
  const isWorkElsewhere =
    mood === 'live' &&
    rows.some((row) => row.requestIndex !== lastIndex && MOVING.has(rowConditionOf({ row })));
  if (isAgentAsking || isWorkElsewhere) {
    return hasAnswer ? 'over' : 'live';
  }
  return mood;
};

type PlanPlaceParams = {
  readonly rows: ReadonlyArray<RunGraphRow>;
  readonly plan: WorkPlan | null;
  readonly lastIndex: number;
};

const planIndexOf = ({ rows, plan, lastIndex }: PlanPlaceParams): number =>
  rows
    .filter(
      ({ delegationId }) =>
        delegationId !== null && plan?.labelByDelegationId.has(delegationId) === true,
    )
    .reduce<number | null>(
      (latest, { requestIndex }) => Math.max(latest ?? requestIndex, requestIndex),
      null,
    ) ?? lastIndex;

type FlatParams = {
  readonly agents: ReadonlyArray<WorkAgent>;
};

const flatOf = ({ agents }: FlatParams): ReadonlyArray<WorkAgent> =>
  agents.flatMap((agent) => [agent, ...agent.helpers]);

const entryStateOf = ({ rows, mood, isLast, answer }: StateParams): WorkState => {
  const conditions = rows.map(({ row }) => rowConditionOf({ row }));
  if (conditions.includes('needsYou') || (isLast && mood === 'asking')) {
    return 'needsYou';
  }
  if (
    conditions.includes('running') ||
    conditions.includes('waiting') ||
    (isLast && mood === 'live')
  ) {
    return 'running';
  }
  const hasWrong = rows.some(
    ({ row, isRepaired }) => !isRepaired && rowConditionOf({ row }) === 'notOk',
  );
  if (hasWrong || (isLast && mood === 'failed')) {
    return 'notOk';
  }
  const isCutShort = conditions.includes('stopped') || (isLast && mood === 'stopped');
  return isCutShort && (answer?.answer ?? null) === null ? 'stopped' : 'done';
};

export const requestEntriesOf = ({
  view,
  graph,
  speech,
  known,
  mood,
}: Params): ReadonlyArray<WorkEntry> => {
  const requests = [...(view.requests ?? [])].sort(
    (first, second) => first.createdAt - second.createdAt,
  );
  const boundaries = requestBoundariesOf({ messages: view.requests });
  const answers = leadAnswersOf({ view, boundaries, speech });
  const plan = workPlanOf({ view });
  const rowsByIndex = groupedBy({ items: graph.rows, keyOf: ({ item }) => item.requestIndex });
  const ownedUrls = new Set(graph.rows.flatMap((row) => row.story.made.pullRequest?.url ?? []));
  const takenUrls = new Set<string>();
  const correctedMs = [
    ...speech.editMs,
    ...view.artifacts
      .filter(({ artifact, updatedAt }) => updatedAt > artifact.createdAt)
      .map(({ updatedAt }) => updatedAt),
  ];
  const lastIndex = answers.length - 1;
  const planIndex = planIndexOf({ rows: graph.rows, plan, lastIndex });
  const lastMood = lastMoodOf({
    rows: graph.rows,
    lastIndex,
    hasAnswer: (answers[lastIndex]?.answer ?? null) !== null,
    mood,
  });
  return answers.map((said, index): WorkEntry => {
    const isLast = index === lastIndex;
    const message = index === 0 ? null : (requests[index - 1] ?? null);
    const text = message === null ? view.rootAsk : message.text;
    const author = text === null || text === undefined ? null : messageAuthorOf({ text });
    const rows: ReadonlyArray<RunGraphRow> = rowsByIndex.get(index) ?? [];
    const isMoving = rows.some((row) => MOVING.has(rowConditionOf({ row })));
    const isClosedAsDone = said.answer !== null && !isMoving && (!isLast || lastMood === 'over');
    const repairedKeys = new Set(
      rows.flatMap((row) =>
        rowConditionOf({ row }) === 'notOk' &&
        isRepairedOf({ row, rows, correctedMs, isClosedAsDone })
          ? [row.key]
          : [],
      ),
    );
    const agents = workAgentsOf({ rows, repairedKeys });
    const flat = flatOf({ agents });
    const isLive = isMoving || (isLast && (lastMood === 'live' || lastMood === 'asking'));
    const { steps, rest } = workStepsOf({
      plan,
      agents,
      isWholePlanShown: index === planIndex && isLive,
    });
    return {
      key: `request:${index}`,
      index,
      atMs: message === null ? view.tree.createdAt : message.createdAt,
      request: plainTextOf({ text: author === null ? null : author.words }),
      addedText: author === null ? null : author.added,
      isByAssistant: author?.isAssistant === true,
      answer: said.answer,
      answerGap: said.gap,
      state: entryStateOf({ rows: flat, mood: lastMood, isLast, answer: said }),
      isLive,
      isLeadAsking: isLast && lastMood === 'asking',
      results: workResultsOf({
        rows,
        artifacts: view.artifacts,
        known,
        leadText: said.rawText,
        takenUrls,
        ownedUrls,
      }),
      steps,
      agents: rest,
      rows: flat,
    };
  });
};
