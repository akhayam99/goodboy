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
  const openDrawer = useAppStore((state) => state.openDrawer);
  const showMeetingList = useAppStore((state) => state.showMeetingList);
  const isFullPage = useAppStore(
    (state) => state.meetingsView.kind === 'meeting' && state.meetingsView.meetingId === meetingId,
  );
  const restoreMeeting = useAppStore((state) => state.restoreMeeting);
  const undo = useAppStore((state) => state.meetingUndos[meetingId]);
  const hasUndo = undo !== undefined;
  const copy = deletedLineOf({ minutes: undo?.minutes ?? 0 });
  const showMeetings = (): void => {
    if (isFullPage) {
      showMeetingList();
      return;
    }
    openDrawer({ kind: 'calendar-notes', sessionId: null, payload: { tab: 'meetings' } });
  };
  const restore = async (): Promise<void> => {
    setIsRestoring(true);
    try {
      await restoreMeeting({ meetingId });
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div data-meeting-deleted="" className="flex min-w-0 flex-col gap-default">
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title={MEETING_DELETED_LINE}
        body={
          hasUndo ? (
            <>
              {copy.line} {copy.undoHint}
            </>
          ) : (
            copy.finalLine
          )
        }
        actions={
          <>
            {hasUndo ? (
              <Button
                size="sm"
                variant="primary"
                disabled={isRestoring}
                onClick={() => void restore()}
              >
                {copy.undoLabel}
              </Button>
            ) : null}
            <Button size="sm" variant="secondary" onClick={showMeetings}>
              Show meetings
            </Button>
          </>
        }
      />
    </div>
  );
};
