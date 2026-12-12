import { useEffect, type ReactNode } from 'react';
import { DrawerFrame, SkeletonText } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { useMeetingDetail } from '../hooks/useMeetingDetail';
import { MeetingActions } from './MeetingActions';
import { MeetingLiveBar } from './MeetingLiveBar';
import { MeetingPanel } from './MeetingPanel';

type Props = {
  readonly meetingId: MeetingId;
  readonly fromEventId: string | null;
  readonly notice?: ReactNode;
  readonly onClose: () => void;
};

export const MeetingDrawer = ({ meetingId, fromEventId, notice, onClose }: Props) => {
  const { detail, meeting, isDeleted, prepare, meta, minutes } = useMeetingDetail({ meetingId });
  const isLoaded = useAppStore((state) => state.meetingPage?.meetingId === meetingId);
  const deleteMeetingWithUndo = useAppStore((state) => state.deleteMeetingWithUndo);

  useEffect(() => {
    if (!isLoaded) {
      const { showMeetingDetail, loadMeetingPage } = useAppStore.getState();
      showMeetingDetail({ meetingId });
      void loadMeetingPage({ meetingId });
    }
  }, [isLoaded, meetingId]);

  return (
    <DrawerFrame
      title={meeting?.titleSnapshot ?? 'Meeting'}
      icon={CONCEPT_ICONS.meetings}
      titleContent={
        <span className="min-w-0 truncate text-body text-muted-foreground">Meeting</span>
      }
      page={{
        label: 'Open the meeting page',
        onOpen: () => void useAppStore.getState().viewMeeting({ meetingId }),
      }}
      back={
        fromEventId === null
          ? undefined
          : {
              label: 'Back to event',
              onBack: () =>
                useAppStore.getState().openDrawer({
                  kind: 'calendar-event',
                  sessionId: null,
                  payload: { eventId: fromEventId },
                }),
            }
      }
      menu={
        detail === null ? undefined : (
          <MeetingActions
            detail={detail}
            onDelete={() => void deleteMeetingWithUndo({ meetingId, minutes })}
          />
        )
      }
      onClose={onClose}
    >
      <div data-meeting-drawer={meetingId} className="flex min-w-0 flex-col gap-section">
        <header className="flex min-w-0 flex-col gap-tight">
          <h2 className="text-title text-foreground">{meeting?.titleSnapshot ?? 'Meeting'}</h2>
          {meta === undefined ? null : (
            <p className="text-body tabular-nums text-muted-foreground">{meta}</p>
          )}
        </header>
        {detail === null ? null : <MeetingLiveBar detail={detail} />}
        {meeting === null && !isDeleted ? (
          <SkeletonText lines={3} label="Opening the meeting" />
        ) : null}
        {notice}
        <MeetingPanel
          meetingId={meetingId}
          detail={detail}
          isDeleted={isDeleted}
          prepare={prepare}
          layout="tabs"
        />
      </div>
    </DrawerFrame>
  );
};
