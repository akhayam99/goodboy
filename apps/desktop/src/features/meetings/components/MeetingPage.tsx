import { useState } from 'react';
import { PaneShell } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { PlaceSkeleton } from '../../../shared/components/PlaceSkeleton';
import { StudioDetail } from '../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../shared/utils/names';
import { useMeetingDetail } from '../hooks/useMeetingDetail';
import type { MeetingTab } from '../meetingTab';
import { MeetingActions } from './MeetingActions';
import { MeetingLiveBar } from './MeetingLiveBar';
import { MeetingPanel } from './MeetingPanel';

type Props = {
  readonly meetingId: MeetingId;
  readonly initialTab: MeetingTab;
};

export const MeetingPage = ({ meetingId, initialTab }: Props) => {
  const [tab, setTab] = useState<MeetingTab>(initialTab);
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
        toolbar={detail === null ? undefined : <MeetingLiveBar detail={detail} prepare={prepare} />}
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
          tab={tab}
          onTab={setTab}
        />
      </PaneShell>
    </StudioDetail>
  );
};
