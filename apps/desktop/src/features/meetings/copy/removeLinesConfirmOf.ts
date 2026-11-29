import { countNoun } from '../../../shared/utils/countNoun';
import type { MeetingConfirmCopy } from './meetingConfirmCopy';

type Params = {
  readonly speakerName: string;
  readonly lineCount: number;
};

export const removeLinesConfirmOf = ({ speakerName, lineCount }: Params): MeetingConfirmCopy => ({
  title: `Remove ${speakerName}'s lines?`,
  line: `Deletes ${countNoun({ count: lineCount, one: 'line' })} from this transcript and from the next report you prepare. A report already prepared keeps its text until you prepare it again. This can't be undone.`,
  confirmLabel: 'Remove lines',
  cancelLabel: 'Cancel',
});
