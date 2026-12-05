import { Button } from '@goodboy/ui';
import { MEETING_STOP_FIRST_LINE } from '../../../store/slices/meetings/meetingsErrors';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';

type Props = {
  readonly detail: MeetingPageDetail;
  readonly onDelete: () => void;
};

export const MeetingActions = ({ detail, onDelete }: Props) => {
  const { state } = detail;
  const canDelete = state.transcriptMinutes !== null || state.hasReport;

  return (
    <div data-meeting-actions="" className="flex min-w-0 flex-wrap items-center justify-end gap-2">
      {canDelete && state.isTranscribing ? (
        <span className="text-meta text-faint-foreground">{MEETING_STOP_FIRST_LINE}</span>
      ) : null}
      {canDelete && !state.isTranscribing ? (
        <Button size="sm" variant="ghost-danger" intent="destructive" onClick={onDelete}>
          Delete transcript
        </Button>
      ) : null}
    </div>
  );
};
