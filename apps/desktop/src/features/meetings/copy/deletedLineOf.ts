import { countNoun } from '../../../shared/utils/countNoun';
import { MEETING_STAYS_LINE } from './meetingStaysLine';

type Params = {
  readonly minutes: number;
};

type DeletedCopy = Readonly<{
  line: string;
  undoLabel: string;
}>;

export const deletedLineOf = ({ minutes }: Params): DeletedCopy => ({
  line: `Deleted ${countNoun({ count: minutes, one: 'minute' })} of text, the speaker names and the report. ${MEETING_STAYS_LINE}`,
  undoLabel: 'Undo',
});
