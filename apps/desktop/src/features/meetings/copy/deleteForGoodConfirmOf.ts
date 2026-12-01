import { countNoun } from '../../../shared/utils/countNoun';
import type { MeetingConfirmCopy } from './meetingConfirmCopy';
import { MEETING_STAYS_LINE } from './meetingStaysLine';

type Params = {
  readonly minutes: number;
};

export const deleteForGoodConfirmOf = ({ minutes }: Params): MeetingConfirmCopy => ({
  title: 'Delete this transcript for good?',
  line: `Removes ${countNoun({ count: minutes, one: 'minute' })} of text, the speaker names and the report. ${MEETING_STAYS_LINE} This can't be undone.`,
  confirmLabel: 'Delete for good',
  cancelLabel: 'Cancel',
});
