import type { AgentStoppedBy, PullRequestStateKind } from '@goodboy/types';
import type { Tone } from '@goodboy/ui';
import { numberWordOf } from '../../../shared/utils/numberWordOf';
import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { isLeftNotOk } from './isLeftNotOk';
import { rowConditionOf, type RowCondition } from './rowConditionOf';
import { stoppedTextOf } from './stoppedTextOf';
import type { WorkEntry, WorkRequest } from './workTypes';

export type WorkTarget = Readonly<{
  entryIndex: number;
  rowKey: string | null;
}>;

export type TallyPart =
  | Readonly<{ kind: 'text'; text: string }>
  | Readonly<{
      kind: 'word';
      key: string;
      text: string;
      tone: Tone;
      targets: ReadonlyArray<WorkTarget>;
    }>;

type EntriesParams = {
  readonly entries: ReadonlyArray<WorkEntry>;
};

type Params = EntriesParams & {
  readonly leadStoppedBy?: AgentStoppedBy | null;
};

type RowsParams = EntriesParams & {
  readonly condition: RowCondition;
};

type OpenRequest = Readonly<{ request: WorkRequest; target: WorkTarget }>;

type RequestGroupParams = {
  readonly requests: ReadonlyArray<OpenRequest>;
};

type CountParams = {
  readonly count: number;
};

const REQUEST_WORDS = {
  draft: { text: 'a draft', many: 'drafts', tone: 'neutral' },
  open: { text: 'open', many: 'open', tone: 'success' },
  approved: { text: 'ready to merge', many: 'ready to merge', tone: 'success' },
  queued: { text: 'in the merge queue', many: 'in the merge queue', tone: 'warning' },
  merged: { text: 'merged', many: 'merged', tone: 'merged' },
  closed: { text: 'closed', many: 'closed', tone: 'neutral' },
} as const satisfies Readonly<
  Record<
    PullRequestStateKind,
    { readonly text: string; readonly many: string; readonly tone: Tone }
  >
>;

const OPENED = { text: 'opened', many: 'opened', tone: 'neutral' } as const;

const NAMED_REQUESTS = 2;

const isVerbOf = ({ count }: CountParams): string => (count === 1 ? 'is' : 'are');

const numberWordAtStartOf = ({ count }: CountParams): string =>
  sentenceCase({ text: numberWordOf({ count }) });

const rowTargetsOf = ({ entries, condition }: RowsParams): ReadonlyArray<WorkTarget> =>
  entries.flatMap((entry) =>
    entry.rows.flatMap((agent) =>
      (
        condition === 'notOk'
          ? isLeftNotOk({ agent })
          : rowConditionOf({ row: agent.row }) === condition
      )
        ? [{ entryIndex: entry.index, rowKey: agent.row.key }]
        : [],
    ),
  );

const requestPartsOf = ({ requests }: RequestGroupParams): ReadonlyArray<TallyPart> => {
  const states = [...new Set(requests.map(({ request }) => request.state))];
  return states.flatMap((state): ReadonlyArray<TallyPart> => {
    const group = requests.filter(({ request }) => request.state === state);
    const words = state === null ? OPENED : REQUEST_WORDS[state];
    const isNamed = group.length <= NAMED_REQUESTS;
    const names = isNamed
      ? group.flatMap(({ request, target }, index): ReadonlyArray<TallyPart> => [
          ...(index === 0 ? [] : [{ kind: 'text', text: ' and ' } as const]),
          {
            kind: 'word',
            key: `request:${request.url ?? request.label}`,
            text: request.label,
            tone: 'neutral',
            targets: [target],
          },
        ])
      : [
          {
            kind: 'text',
            text: `${numberWordAtStartOf({ count: group.length })} pull requests`,
          } as const,
        ];
    return [
      ...names,
      { kind: 'text', text: ` ${isVerbOf({ count: group.length })} ` },
      {
        kind: 'word',
        key: `requests:${state ?? 'opened'}`,
        text: group.length === 1 ? words.text : words.many,
        tone: words.tone,
        targets: group.map(({ target }) => target),
      },
      { kind: 'text', text: '. ' },
    ];
  });
};

const answersTextOf = ({ entries }: EntriesParams): string | null => {
  const { length: count } = entries;
  const isUnknown = entries.some(
    ({ answer, answerGap }) => answer === null && answerGap !== null && answerGap !== 'below',
  );
  if (isUnknown) {
    return null;
  }
  const missing = entries.filter(
    ({ answer, answerGap }) => answer === null && answerGap !== 'below',
  ).length;
  if (missing === 0) {
    return count === 1
      ? 'Your request is answered.'
      : `Your ${numberWordOf({ count })} requests are answered.`;
  }
  if (count === 1) {
    return 'Your request has no answer.';
  }
  const verb = missing === 1 ? 'has' : 'have';
  return `${numberWordAtStartOf({ count: missing })} of your ${numberWordOf({ count })} requests ${verb} no answer.`;
};

const restOf = ({ entries, leadStoppedBy }: Params): ReadonlyArray<TallyPart> => {
  const last = entries.at(-1);
  if (last === undefined) {
    return [];
  }
  if (last.state === 'running') {
    return [
      { kind: 'text', text: 'The Lead is ' },
      {
        kind: 'word',
        key: 'lead',
        text: 'at work',
        tone: 'info',
        targets: [{ entryIndex: last.index, rowKey: null }],
      },
      { kind: 'text', text: '.' },
    ];
  }
  if (last.isRunStopped) {
    return [{ kind: 'text', text: stoppedTextOf({ by: leadStoppedBy }) }];
  }
  if (last.state === 'notOk') {
    return [{ kind: 'text', text: "The Lead couldn't go on." }];
  }
  const text = answersTextOf({ entries });
  return text === null ? [] : [{ kind: 'text', text }];
};

export const workTallyOf = ({
  entries,
  leadStoppedBy = null,
}: Params): ReadonlyArray<TallyPart> => {
  const parts: Array<TallyPart> = [];
  const asking = rowTargetsOf({ entries, condition: 'needsYou' });
  const leadAsks = entries.filter((entry) => entry.isLeadAsking);
  const running = rowTargetsOf({ entries, condition: 'running' });
  const waiting = rowTargetsOf({ entries, condition: 'waiting' });
  const wrong = rowTargetsOf({ entries, condition: 'notOk' });
  const requests = entries.flatMap((entry) =>
    entry.results.requests.map((request) => ({
      request,
      target: { entryIndex: entry.index, rowKey: null },
    })),
  );
  const reports = entries.flatMap((entry) =>
    entry.results.artifacts
      .filter(({ kind }) => kind === 'report')
      .map(() => ({ entryIndex: entry.index, rowKey: null })),
  );
  if (asking.length > 0 || leadAsks.length > 0) {
    const count = asking.length;
    parts.push(
      {
        kind: 'text',
        text:
          count === 0
            ? 'The Lead '
            : `${numberWordAtStartOf({ count })} ${count === 1 ? 'agent' : 'agents'} `,
      },
      {
        kind: 'word',
        key: 'needsYou',
        text: count > 1 ? 'need you' : 'needs you',
        tone: 'warning',
        targets:
          count === 0
            ? leadAsks.map((entry) => ({ entryIndex: entry.index, rowKey: null }))
            : asking,
      },
      { kind: 'text', text: '. ' },
    );
  }
  if (running.length > 0) {
    const noun = asking.length > 0 ? '' : running.length === 1 ? ' agent' : ' agents';
    parts.push(
      {
        kind: 'text',
        text: `${numberWordAtStartOf({ count: running.length })}${noun} ${isVerbOf({ count: running.length })} `,
      },
      { kind: 'word', key: 'running', text: 'at work', tone: 'info', targets: running },
      {
        kind: 'text',
        text:
          waiting.length === 0
            ? '. '
            : ` and ${numberWordOf({ count: waiting.length })} ${
                waiting.length === 1 ? 'waits' : 'wait'
              }. `,
      },
    );
  }
  if (running.length === 0 && waiting.length > 0) {
    parts.push({
      kind: 'text',
      text: `${numberWordAtStartOf({ count: waiting.length })} ${
        waiting.length === 1 ? 'agent waits' : 'agents wait'
      } to start. `,
    });
  }
  parts.push(...requestPartsOf({ requests }));
  if (reports.length > 0) {
    const { length: count } = reports;
    parts.push(
      {
        kind: 'text',
        text: `${numberWordAtStartOf({ count })} ${count === 1 ? 'report' : 'reports'} ${isVerbOf({ count })} `,
      },
      { kind: 'word', key: 'reports', text: 'ready', tone: 'neutral', targets: reports },
      { kind: 'text', text: '. ' },
    );
  }
  if (wrong.length > 0) {
    const { length: count } = wrong;
    parts.push(
      {
        kind: 'text',
        text: `${numberWordAtStartOf({ count })} ${count === 1 ? 'agent ended' : 'agents ended'} `,
      },
      { kind: 'word', key: 'notOk', text: 'not ok', tone: 'danger', targets: wrong },
      { kind: 'text', text: '. ' },
    );
  }
  return parts.length === 0 ? restOf({ entries, leadStoppedBy }) : parts;
};
