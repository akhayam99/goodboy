import { Button, ICON_SIZE, Notice } from '@goodboy/ui';
import { ChevronLeft } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { MEETING_DELETED_LINE } from '../../../store/slices/meetings/meetingsErrors';

export const MeetingDeleted = () => {
  const openMeetings = useAppStore((state) => state.openMeetings);
  return (
    <div data-meeting-deleted="" className="flex min-w-0 flex-col gap-3">
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title={MEETING_DELETED_LINE}
        body="Its transcript, speaker names and report are gone. Notes you typed stay in your list."
        actions={
          <Button size="sm" variant="secondary" onClick={openMeetings}>
            <ChevronLeft size={ICON_SIZE.control} aria-hidden />
            Show meetings
          </Button>
        }
      />
    </div>
  );
};
