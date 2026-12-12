import { PaneShell } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { PlaceSkeleton } from '../../../shared/components/PlaceSkeleton';
import { StudioDetail } from '../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../shared/utils/names';
import { useMeetingDetail } from '../hooks/useMeetingDetail';
import { MeetingActions } from './MeetingActions';
import { MeetingLiveBar } from './MeetingLiveBar';
import { MeetingPanel } from './MeetingPanel';

type Props = {
  readonly meetingId: MeetingId;
};

export const MeetingPage = ({ meetingId }: Props) => {
  const { detail, meeting, isDeleted, prepare, meta, minutes } = useMeetingDetail({ meetingId });
  const deleteMeetingWithUndo = useAppStore((state) => state.deleteMeetingWithUndo);

  if (meeting === null && !isDeleted) {
    return (
      <StudioDetail>
        <PlaceSkeleton shape="prose" page="calendarMeeting" label="Loading the meeting" />
      </StudioDetail>
    );
  }

  return (
    <StudioDetail>
      <PaneShell
        page="calendarMeeting"
        title={meeting?.titleSnapshot ?? NAMES.meetings}
        meta={meta}
        toolbar={detail === null ? undefined : <MeetingLiveBar detail={detail} />}
        actions={
          detail === null ? undefined : (
            <MeetingActions
              detail={detail}
              onDelete={() => void deleteMeetingWithUndo({ meetingId, minutes })}
            />
          )
        }
      >
        <MeetingPanel
          meetingId={meetingId}
          detail={detail}
          isDeleted={isDeleted}
          prepare={prepare}
          layout="columns"
        />
      </PaneShell>
    </StudioDetail>
  );
};
