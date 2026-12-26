import { doneCountsOf } from '../../home/model/doneCountsOf';
import { restSentenceOf } from '../../home/model/restSentenceOf';
import type { Since } from '../../home/model/sinceOf';
import type { TraceRow } from '../../home/model/traceOf';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import type { Answer, AnswerItem } from '../answer';
import { answerOf } from './answerOf';

type Params = {
  readonly state: AppStore;
  readonly rows: ReadonlyArray<TraceRow>;
  readonly since: Since;
  readonly now: number;
};

type RowParams = {
  readonly state: AppStore;
  readonly row: TraceRow;
};

const STEP_WORD = {
  opened: 'opened',
  approved: 'approved',
  merged: 'merged',
  closed: 'closed',
} as const satisfies Record<Extract<TraceRow, { readonly kind: 'request' }>['step'], string>;

const happenedDetailOf = ({ row }: Pick<RowParams, 'row'>): string => {
  if (row.kind === 'request') {
    return `${row.number} ${STEP_WORD[row.step]}`;
  }
  return row.kind === 'stopped' ? 'A run stopped' : 'A report was written';
};

const happenedItemsOf = ({ state, row }: RowParams): ReadonlyArray<AnswerItem> => {
  if (row.kind === 'meeting') {
    return [];
  }
  const session = sessionById(state.sessions, row.sessionId);
  return session === undefined
    ? []
    : [
        {
          key: row.id,
          label: session.goal,
          detail: happenedDetailOf({ row }),
          target: { kind: 'session', sessionId: session.id },
        },
      ];
};

export const happenedAnswerOf = ({ state, rows, since, now }: Params): Answer => {
  const headline = restSentenceOf({
    workingCount: 0,
    readyCount: 0,
    limit: null,
    done: { status: 'known', value: doneCountsOf({ rows }) },
    since: since.words,
    day: { status: 'known', value: null },
  })
    .map((part) => part.text)
    .join('')
    .trim();
  return answerOf({
    headline: headline === '' ? `Nothing was finished ${since.words}.` : headline,
    now,
    items: rows.flatMap((row) => happenedItemsOf({ state, row })),
  });
};
