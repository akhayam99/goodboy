import { useState } from 'react';
import { Button, Notice } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { MEETING_DELETED_LINE } from '../../../store/slices/meetings/meetingsErrors';
import { deletedLineOf } from '../copy/deletedLineOf';

type Props = {
  readonly meetingId: MeetingId;
};

export const MeetingDeleted = ({ meetingId }: Props) => {
  const [isRestoring, setIsRestoring] = useState(false);
  const showMeetingList = useAppStore((state) => state.showMeetingList);
  const restoreMeeting = useAppStore((state) => state.restoreMeeting);
  const undo = useAppStore((state) => state.meetingUndos[meetingId]);
  const deleted = undo === undefined ? null : deletedLineOf({ minutes: undo.minutes });
  const restore = async (): Promise<void> => {
    setIsRestoring(true);
    try {
      await restoreMeeting({ meetingId });
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div data-meeting-deleted="" className="flex min-w-0 flex-col gap-3">
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title={MEETING_DELETED_LINE}
        body={
          deleted === null
            ? 'Its transcript and report are gone. Notes you typed stay.'
            : deleted.line
        }
        actions={
          <>
            {deleted === null ? null : (
              <Button
                size="sm"
                variant="primary"
                disabled={isRestoring}
                onClick={() => void restore()}
              >
                {deleted.undoLabel}
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={showMeetingList}>
              Show meetings
            </Button>
          </>
        }
      />
    </div>
  );
};
