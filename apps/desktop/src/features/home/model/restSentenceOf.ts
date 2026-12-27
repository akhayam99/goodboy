import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { WORK_STATE_TONE } from '../../../shared/utils/workStateTone';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import type { BriefPart } from './briefPart';
import { numberWordOf } from '../../../shared/utils/numberWordOf';
import type { DayFact } from './dayFactOf';
import type { NoteCounts } from '../homeNotes';
import { notesSentenceOf } from './notesSentenceOf';
import type { DoneCounts } from './doneCountsOf';
import type { Since } from './sinceOf';

type Read<Value> = Readonly<{ status: 'reading' }> | Readonly<{ status: 'known'; value: Value }>;

type Params = {
  readonly workingCount: number;
  readonly readyCount: number;
  readonly limit: Readonly<{ until: string | null }> | null;
  readonly done: Read<DoneCounts>;
  readonly since: Since['words'];
  readonly day: Read<DayFact | null>;
  readonly notes?: NoteCounts;
  readonly room?: SentenceRoom;
};

const NO_NOTES: NoteCounts = { late: 0, today: 0 };

export type SentenceRoom = 'full' | 'short' | 'no-merged' | 'least';

export const SENTENCE_ROOMS: ReadonlyArray<SentenceRoom> = ['full', 'short', 'no-merged', 'least'];

type CountParams = {
  readonly count: number;
};

type ClauseParams = CountParams & {
  readonly one: string;
  readonly many: string;
  readonly door: Extract<BriefPart, { readonly kind: 'door' }>;
};

type Clause = ReadonlyArray<BriefPart>;

type JoinParams = {
  readonly clauses: ReadonlyArray<Clause>;
  readonly end: string;
};

type DayParams = {
  readonly fact: DayFact;
  readonly isJoinShown: boolean;
};

const clauseOf = ({ count, one, many, door }: ClauseParams): ReadonlyArray<Clause> =>
  count === 0
    ? []
    : [
        [
          {
            kind: 'text',
            text: `${[numberWordOf({ count }), count === 1 ? one : many].filter((word) => word !== '').join(' ')} `,
          },
          door,
        ],
      ];

const joinedClausesOf = ({ clauses, end }: JoinParams): ReadonlyArray<BriefPart> => {
  const parts = clauses.flatMap((clause, index): Clause => {
    const joint = index === 0 ? '' : index === clauses.length - 1 ? ' and ' : ', ';
    const [first, ...rest] = clause;
    return first?.kind === 'text'
      ? [
          {
            ...first,
            text: `${joint}${index === 0 ? sentenceCase({ text: first.text }) : first.text}`,
          },
          ...rest,
        ]
      : clause;
  });
  return parts.length === 0 ? [] : [...parts, { kind: 'text', text: `${end} ` }];
};

const daySentenceOf = ({ fact, isJoinShown }: DayParams): ReadonlyArray<BriefPart> => {
  switch (fact.kind) {
    case 'meeting-now':
      return [
        { kind: 'text', text: 'You have ' },
        { kind: 'door', text: 'a meeting now', tone: 'neutral', door: 'day' },
        ...(fact.meeting.call === null || !isJoinShown
          ? []
          : [
              { kind: 'text' as const, text: ', ' },
              { kind: 'join' as const, text: 'join it' },
            ]),
        { kind: 'text', text: '.' },
      ];
    case 'free-until':
      return [
        { kind: 'text', text: 'You are free until ' },
        { kind: 'door', text: formatClock({ at: fact.atMs }), tone: 'neutral', door: 'day' },
        { kind: 'text', text: '.' },
      ];
    case 'reminder':
      return [
        { kind: 'text', text: 'Your next reminder is at ' },
        { kind: 'door', text: formatClock({ at: fact.atMs }), tone: 'neutral', door: 'day' },
        { kind: 'text', text: '.' },
      ];
    case 'provider-back':
      return [
        { kind: 'text', text: `${PROVIDER_LABEL[fact.providerId]} is back at ` },
        { kind: 'door', text: formatClock({ at: fact.atMs }), tone: 'neutral', door: 'day' },
        { kind: 'text', text: '.' },
      ];
    default: {
      const exhaustive: never = fact;
      return exhaustive;
    }
  }
};

export const restSentenceOf = ({
  workingCount,
  readyCount,
  limit,
  done,
  since,
  day,
  notes = NO_NOTES,
  room = 'full',
}: Params): ReadonlyArray<BriefPart> => {
  const isFull = room === 'full';
  const now: ReadonlyArray<BriefPart> = [
    ...(limit === null
      ? []
      : [
          {
            kind: 'door' as const,
            text: 'No agent can work',
            tone: WORK_STATE_TONE.failed,
            door: 'limit' as const,
          },
          {
            kind: 'text' as const,
            text: limit.until === null ? ' now. ' : ` until ${limit.until}. `,
          },
        ]),
    ...joinedClausesOf({
      clauses: clauseOf({
        count: workingCount,
        one: 'session is',
        many: 'sessions are',
        door: { kind: 'door', text: 'at work', tone: WORK_STATE_TONE.running, door: 'working' },
      }),
      end: '.',
    }),
    ...joinedClausesOf({
      clauses: clauseOf({
        count: readyCount,
        one: isFull ? 'pull request is' : 'is',
        many: isFull ? 'pull requests are' : 'are',
        door: { kind: 'door', text: 'ready to merge', tone: WORK_STATE_TONE.ready, door: 'ready' },
      }),
      end: '.',
    }),
  ];
  if (done.status === 'reading') {
    return now;
  }
  const { merged, stopped, unwritten, other } = done.value;
  const hasNamed = merged + stopped + unwritten > 0;
  const isStoppedOnly = room === 'no-merged' || room === 'least';
  const past = joinedClausesOf({
    clauses: [
      ...clauseOf({
        count: isStoppedOnly ? 0 : merged,
        one: isFull ? 'pull request was' : 'was',
        many: isFull ? 'pull requests were' : 'were',
        door: { kind: 'door', text: 'merged', tone: WORK_STATE_TONE.merged, door: 'done' },
      }),
      ...clauseOf({
        count: stopped,
        one: isFull ? 'run' : '',
        many: isFull ? 'runs' : '',
        door: { kind: 'door', text: 'stopped', tone: WORK_STATE_TONE.failed, door: 'done' },
      }),
      ...clauseOf({
        count: isStoppedOnly ? 0 : unwritten,
        one: 'meeting was',
        many: 'meetings were',
        door: { kind: 'door', text: 'not transcribed', tone: WORK_STATE_TONE.failed, door: 'done' },
      }),
      ...clauseOf({
        count: hasNamed || isStoppedOnly ? 0 : other,
        one: 'thing got',
        many: 'things got',
        door: { kind: 'door', text: 'done', tone: 'neutral', door: 'done' },
      }),
    ],
    end: ` ${since}.`,
  });
  return [
    ...now,
    ...past,
    ...notesSentenceOf({ notes, isTodayShown: room !== 'least' }),
    ...(day.status === 'reading' ||
    day.value === null ||
    room === 'least' ||
    (day.value.kind === 'reminder' && notes.today > 0)
      ? []
      : daySentenceOf({ fact: day.value, isJoinShown: isFull })),
  ];
};
