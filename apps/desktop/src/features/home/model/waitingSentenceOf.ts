import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { WORK_STATE_TONE } from '../../../shared/utils/workStateTone';
import type { BriefPart } from './briefPart';
import { numberWordOf } from '../../../shared/utils/numberWordOf';

type Params = {
  readonly count: number;
  readonly isKnown: boolean;
  readonly hasSessions: boolean;
};

export const waitingSentenceOf = ({
  count,
  isKnown,
  hasSessions,
}: Params): ReadonlyArray<BriefPart> => {
  if (count > 0) {
    return [
      {
        kind: 'text',
        text: `${sentenceCase({ text: numberWordOf({ count }) })} ${count === 1 ? 'thing' : 'things'} `,
      },
      {
        kind: 'door',
        text: count === 1 ? 'waits for you' : 'wait for you',
        tone: WORK_STATE_TONE['needs-you'],
        door: 'waiting',
      },
      { kind: 'text', text: '.' },
    ];
  }
  if (!isKnown) {
    return [{ kind: 'text', text: "What needs you can't be read.", isStrong: true }];
  }
  return hasSessions
    ? [{ kind: 'text', text: 'Nothing needs you now.', isStrong: true }]
    : [
        { kind: 'text', text: 'Nothing runs yet. ' },
        { kind: 'text', text: 'What should get done first?', isStrong: true },
      ];
};
