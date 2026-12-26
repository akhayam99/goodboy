import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { countWordOf } from './countWordOf';

export type SentencePart = Readonly<{
  text: string;
  tone: 'warning' | 'info' | 'success' | null;
}>;

type Params = {
  readonly waitingCount: number;
  readonly readyCount: number;
  readonly workingCount: number;
  readonly outUntil: string | null;
  readonly isOut: boolean;
  readonly isKnown: boolean;
  readonly hasSessions: boolean;
};

type TextParams = {
  readonly text: string;
};

const quietPartOf = ({ text }: TextParams): SentencePart => ({ text, tone: null });

type CountParams = {
  readonly count: number;
};

const waitingPartsOf = ({ count }: CountParams): ReadonlyArray<SentencePart> => [
  quietPartOf({
    text: `${sentenceCase({ text: countWordOf({ count }) })} ${count === 1 ? 'thing ' : 'things '}`,
  }),
  { text: count === 1 ? 'waits for you' : 'wait for you', tone: 'warning' },
];

const readyPartsOf = ({ count }: CountParams): ReadonlyArray<SentencePart> => [
  quietPartOf({
    text: `${sentenceCase({ text: countWordOf({ count }) })} pull ${
      count === 1 ? 'request is ' : 'requests are '
    }`,
  }),
  { text: 'ready to merge', tone: 'success' },
];

const workingPartsOf = ({ count }: CountParams): ReadonlyArray<SentencePart> => [
  quietPartOf({
    text: `${countWordOf({ count })} ${count === 1 ? 'session is ' : 'sessions are '}`,
  }),
  { text: 'at work', tone: 'info' },
];

export const homeSentenceOf = ({
  waitingCount,
  readyCount,
  workingCount,
  outUntil,
  isOut,
  isKnown,
  hasSessions,
}: Params): ReadonlyArray<SentencePart> => {
  if (isOut) {
    const until =
      outUntil === null ? 'No agent can work now.' : `No agent can work until ${outUntil}.`;
    if (waitingCount === 0) {
      return [quietPartOf({ text: until })];
    }
    return [
      quietPartOf({ text: `${until} ` }),
      ...waitingPartsOf({ count: waitingCount }),
      quietPartOf({ text: '.' }),
    ];
  }
  if (!hasSessions) {
    return [quietPartOf({ text: 'What should get done first?' })];
  }
  const head =
    waitingCount > 0
      ? waitingPartsOf({ count: waitingCount })
      : readyCount > 0
        ? readyPartsOf({ count: readyCount })
        : isKnown
          ? [quietPartOf({ text: 'Nothing needs you now' })]
          : [];
  if (workingCount === 0) {
    return [
      ...(head.length === 0 ? [quietPartOf({ text: 'Home' })] : head),
      quietPartOf({ text: '.' }),
    ];
  }
  const working = workingPartsOf({ count: workingCount });
  if (head.length > 0) {
    return [...head, quietPartOf({ text: ', ' }), ...working, quietPartOf({ text: '.' })];
  }
  const [first, ...rest] = working;
  return [
    ...(first === undefined ? [] : [{ ...first, text: sentenceCase({ text: first.text }) }]),
    ...rest,
    quietPartOf({ text: '.' }),
  ];
};
