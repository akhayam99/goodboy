import { sentenceCase } from '../../../shared/utils/sentenceCase';
import type { NoteCounts } from '../homeNotes';
import type { BriefPart } from './briefPart';
import { numberWordOf } from '../../../shared/utils/numberWordOf';

type Params = {
  readonly notes: NoteCounts;
  readonly isTodayShown: boolean;
};

export const notesSentenceOf = ({ notes, isTodayShown }: Params): ReadonlyArray<BriefPart> => {
  const { late, today } = notes;
  const isLateAlone = today === 0 || !isTodayShown;
  if (late > 0) {
    return [
      {
        kind: 'text',
        text: `${sentenceCase({ text: numberWordOf({ count: late }) })} ${late === 1 ? 'reminder is' : 'reminders are'} `,
      },
      { kind: 'notes', text: 'late', tone: 'warning' },
      {
        kind: 'text',
        text: isLateAlone ? '. ' : `, ${numberWordOf({ count: today })} more for today. `,
      },
    ];
  }
  return isLateAlone
    ? []
    : [
        {
          kind: 'text',
          text: `${sentenceCase({ text: numberWordOf({ count: today }) })} ${today === 1 ? 'reminder is' : 'reminders are'} `,
        },
        { kind: 'notes', text: 'for today', tone: 'neutral' },
        { kind: 'text', text: '. ' },
      ];
};
