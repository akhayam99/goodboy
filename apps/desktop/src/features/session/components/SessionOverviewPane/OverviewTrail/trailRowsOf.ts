import { dayLabelOf } from '../../../../../shared/utils/time/dayLabelOf';
import type { TimelineTopLevelEntry } from '../../../timeline/buildTimelineGroups';
import type {
  SpineEvent,
  SpineItem,
  SpineRequest,
  SpineRun,
  SpineState,
} from '../../../timeline/sessionSpineTypes';
import { entryFallbackOf } from '../../../work/entryFallbackOf';
import { entryTitleOf } from '../../../work/entryTitleOf';
import type { WorkEntry } from '../../../work/workTypes';
import { eventWordsOf } from './eventWordsOf';
import { trailMarkOfEntry, trailMarkOfResult, type TrailMark } from './trailMarkOf';
import { trailResultsOf, type TrailResult } from './trailResultsOf';

type TrailBase = Readonly<{
  id: string;
  atMs: number;
  text: string;
  outcome: string | null;
  agentId: string | null;
  who: string | null;
  isUnread: boolean;
}>;

export type TrailRunRow = TrailBase &
  Readonly<{
    kind: 'run';
    state: SpineState;
    stateWord: string;
    isRoleTitle: boolean;
    entry: TimelineTopLevelEntry;
  }>;

export type TrailFactRow = TrailBase &
  Readonly<{ kind: 'fact'; mark: TrailMark; entry: TimelineTopLevelEntry | null }>;

export type TrailRequestRow = TrailBase &
  Readonly<{
    kind: 'request';
    work: WorkEntry;
    leadAgentId: string;
    results: ReadonlyArray<TrailResult>;
  }>;

export type TrailItemRow = TrailRunRow | TrailFactRow | TrailRequestRow;

export type TrailRow = TrailItemRow | Readonly<{ kind: 'day'; id: string; label: string }>;

type Told = Readonly<{
  isWorkTold: boolean;
  isAskTold: boolean;
}>;

type Params = Told & {
  readonly items: ReadonlyArray<SpineItem>;
  readonly limit: number;
  readonly now: number;
};

type RunParams = Told & {
  readonly run: SpineRun;
};

type EventParams = {
  readonly event: SpineEvent;
};

type RowsParams = Pick<Params, 'limit' | 'now'> & {
  readonly rows: ReadonlyArray<TrailItemRow>;
};

const NOISE: ReadonlySet<string> = new Set(['worktree_created', 'write_destination_changed']);

const isToldAbove = ({ run, isWorkTold, isAskTold }: RunParams): boolean => {
  if (run.state === 'running') {
    return isWorkTold;
  }
  return isAskTold && (run.state === 'needsYou' || run.state === 'needsApproval');
};

const isRoleTitle = ({ run }: Pick<RunParams, 'run'>): boolean => {
  const role = run.meta[0];
  const [first, number, ...rest] = run.title.split(' ');
  if (role === undefined || rest.length > 0) {
    return run.title === role;
  }
  return first === role && (number === undefined || Number.isFinite(Number(number)));
};

const eventRowOf = ({ event }: EventParams): ReadonlyArray<TrailFactRow> => {
  if (event.result === null) {
    return [];
  }
  const subject = event.parts.find((part) => part.kind === 'agent' && part.isSubject);
  return [
    {
      kind: 'fact',
      id: event.id,
      atMs: event.atMs,
      text: eventWordsOf({ event }),
      outcome: null,
      agentId: event.subjectAgentId,
      who: subject?.kind === 'agent' ? subject.label : null,
      isUnread: false,
      mark: trailMarkOfResult({ result: event.result }),
      entry: event.open?.kind === 'entry' ? event.open.entry : null,
    },
  ];
};

const runRowsOf = ({ run, ...told }: RunParams): ReadonlyArray<TrailRunRow | TrailFactRow> => {
  const results = run.events.flatMap((event) => eventRowOf({ event }));
  const isTold = isToldAbove({ run, ...told });
  const isOne = !isTold;
  const head: ReadonlyArray<TrailRunRow> = isTold
    ? []
    : [
        {
          kind: 'run',
          id: run.id,
          atMs: run.atMs,
          text: run.title,
          outcome: run.question ?? (isOne ? (results[0]?.text ?? null) : null),
          agentId: run.agentId,
          who: run.meta[0] ?? null,
          isUnread: run.isUnread,
          state: run.state,
          stateWord: run.stateWord,
          isRoleTitle: isRoleTitle({ run }),
          entry: run.entry,
        },
      ];
  return isOne ? head : [...head, ...results];
};

type RequestParams = Told & {
  readonly request: SpineRequest;
};

const requestRowsOf = ({
  request,
  isWorkTold,
  isAskTold,
}: RequestParams): ReadonlyArray<TrailRequestRow> => {
  const { work, entry } = request;
  const results = trailResultsOf({ request });
  const isToldAlready =
    (work.state === 'running' && isWorkTold) || (work.state === 'needsYou' && isAskTold);
  if (isToldAlready && results.length === 0) {
    return [];
  }
  return [
    {
      kind: 'request',
      id: request.id,
      atMs: request.atMs,
      text: entryTitleOf({ entry: work }),
      outcome:
        request.question ??
        work.answer?.line ??
        entryFallbackOf({ entry: work, leadPhrase: null, lead: entry.agent }),
      agentId: request.leadAgentId,
      who: null,
      isUnread: request.isUnread,
      work,
      results,
      leadAgentId: request.leadAgentId,
    },
  ];
};

const withDaysOf = ({ rows, limit, now }: RowsParams): ReadonlyArray<TrailRow> => {
  const shown = [...rows].sort((first, second) => second.atMs - first.atMs).slice(0, limit);
  return shown.flatMap((row, index): ReadonlyArray<TrailRow> => {
    const label = row.atMs > 0 ? dayLabelOf({ at: row.atMs, now }) : '';
    const before = shown[index - 1];
    const labelBefore =
      before === undefined || before.atMs <= 0 ? '' : dayLabelOf({ at: before.atMs, now });
    return label === '' || label === labelBefore
      ? [row]
      : [{ kind: 'day', id: `day:${label}`, label }, row];
  });
};

export const trailRowsOf = ({ items, limit, now, ...told }: Params): ReadonlyArray<TrailRow> =>
  withDaysOf({
    limit,
    now,
    rows: items.flatMap((item): ReadonlyArray<TrailItemRow> => {
      if (item.kind === 'day') {
        return [];
      }
      if (item.kind === 'request') {
        return requestRowsOf({ request: item, ...told });
      }
      if (item.kind === 'run') {
        return runRowsOf({ run: item, ...told });
      }
      if (item.entry?.kind === 'event' && NOISE.has(item.entry.event.kind)) {
        return [];
      }
      return [
        {
          kind: 'fact',
          id: item.id,
          atMs: item.atMs,
          text: item.text,
          outcome: null,
          agentId: null,
          who: null,
          isUnread: false,
          mark: trailMarkOfEntry({ entry: item.entry }),
          entry: item.entry,
        },
      ];
    }),
  });
