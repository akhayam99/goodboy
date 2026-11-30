import { countNoun } from '../../../shared/utils/countNoun';
import type { MeetingConfirmCopy } from './meetingConfirmCopy';

type Params = {
  readonly minutes: number;
};

export const stopAndDeleteConfirmOf = ({ minutes }: Params): MeetingConfirmCopy => ({
  title: 'Stop and delete this transcript?',
  line: `Deletes the ${countNoun({ count: minutes, one: 'minute' })} of text captured so far. Nothing else is kept. This can't be undone.`,
  confirmLabel: 'Stop and delete',
  cancelLabel: 'Cancel',
});
