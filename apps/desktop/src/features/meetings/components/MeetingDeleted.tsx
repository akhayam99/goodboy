import { Button, Notice } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { MEETING_DELETED_LINE } from '../../../store/slices/meetings/meetingsErrors';

export const MeetingDeleted = () => {
  const showMeetingList = useAppStore((state) => state.showMeetingList);
  return (
    <div data-meeting-deleted="" className="flex min-w-0 flex-col gap-3">
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title={MEETING_DELETED_LINE}
        body="Its transcript and report are gone. Notes you typed stay."
        actions={
          <Button size="sm" variant="secondary" onClick={showMeetingList}>
            Show meetings
          </Button>
        }
      />
    </div>
  );
};
