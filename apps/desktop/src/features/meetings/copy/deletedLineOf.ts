import { countNoun } from '../../../shared/utils/countNoun';
import { MEETING_STAYS_LINE } from './meetingStaysLine';

type Params = {
  readonly minutes: number;
};

type DeletedCopy = Readonly<{
  line: string;
  undoLabel: string;
  undoHint: string;
  finalLine: string;
}>;

export const deletedLineOf = ({ minutes }: Params): DeletedCopy => ({
  line: `${
    minutes === 0
      ? 'Deleted the report and the speaker names.'
      : `Deleted ${countNoun({ count: minutes, one: 'minute' })} of text, the speaker names and the report.`
  } ${MEETING_STAYS_LINE}`,
  undoLabel: 'Undo',
  undoHint: 'Undo works for 30 seconds.',
  finalLine: `Its transcript and report are gone. ${MEETING_STAYS_LINE} Undo is over, so this delete is final.`,
});
