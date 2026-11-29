import { countNoun } from '../../../shared/utils/countNoun';
import type { MeetingConfirmCopy } from './meetingConfirmCopy';

type Params = {
  readonly minutes: number;
};

export const deleteForGoodConfirmOf = ({ minutes }: Params): MeetingConfirmCopy => ({
  title: 'Delete this transcript for good?',
  line: `Removes ${countNoun({ count: minutes, one: 'minute' })} of text, the speaker names and the report. Your notes stay. Todos and sessions made from action items keep their one line. A provider may keep a copy of the text you sent for a report. The two newest database backups made before an update may hold the text until they are replaced. This can't be undone.`,
  confirmLabel: 'Delete for good',
  cancelLabel: 'Cancel',
});
