import { useEffect } from 'react';
import { DrawerFrame, SkeletonText } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { useMeetingDetail } from '../hooks/useMeetingDetail';
import type { MeetingTab } from '../meetingTab';
import { MeetingActions } from './MeetingActions';
import { MeetingLiveBar } from './MeetingLiveBar';
import { MeetingPanel } from './MeetingPanel';

type Props = {
  readonly meetingId: MeetingId;
  readonly tab: MeetingTab;
  readonly fromEventId: string | null;
  readonly onClose: () => void;
};

export const MeetingDrawer = ({ meetingId, tab, fromEventId, onClose }: Props) => {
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
      meta={meta}
      page={{
        label: 'Open the meeting page',
        onOpen: () => void useAppStore.getState().viewMeeting({ meetingId, tab }),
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
      toolbar={detail === null ? undefined : <MeetingLiveBar detail={detail} prepare={prepare} />}
      onClose={onClose}
    >
      <div data-meeting-drawer={meetingId} className="flex min-w-0 flex-col gap-default p-default">
        {meeting === null && !isDeleted ? (
          <SkeletonText lines={3} label="Opening the meeting" />
        ) : null}
        <MeetingPanel
          meetingId={meetingId}
          detail={detail}
          isDeleted={isDeleted}
          prepare={prepare}
          tab={tab}
          onTab={(next) =>
            useAppStore.getState().openDrawer({
              kind: 'calendar-meeting',
              sessionId: null,
              payload: { meetingId, tab: next, fromEventId },
            })
          }
        />
        {detail === null ? null : (
          <MeetingActions
            detail={detail}
            onDelete={() => void deleteMeetingWithUndo({ meetingId, minutes })}
          />
        )}
      </div>
    </DrawerFrame>
  );
};
