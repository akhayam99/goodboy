import { useEffect } from 'react';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { StudioTrail } from '../../../shared/components/StudioShell/StudioTrail';
import { openDestination } from '../../../shared/navigation/openDestination';
import { NAMES } from '../../../shared/utils/names';
import { MeetingsHost } from './MeetingsHost';

type Props = {
  readonly onClose: () => void;
};

export const MeetingsStudio = ({ onClose }: Props) => {
  const isClosed = useAppStore((state) => state.meetingsView.kind === 'closed');
  const isMeeting = useAppStore((state) => state.meetingsView.kind === 'meeting');
  const meetingTitle = useAppStore((state) =>
    state.meetingPage?.status === 'ready'
      ? state.meetingPage.detail.state.meeting.titleSnapshot
      : 'Meeting',
  );
  const showMeetingList = useAppStore((state) => state.showMeetingList);

  useEffect(() => {
    if (isClosed) {
      showMeetingList();
    }
  }, [isClosed, showMeetingList]);

  return (
    <StudioShell
      icon={CONCEPT_ICONS.meetings}
      tone={CONCEPT_TONE.meetings}
      title={NAMES.meetings}
      onClose={onClose}
    >
      {() => (
        <>
          <StudioTrail
            segments={[
              {
                id: 'calendar',
                label: NAMES.calendar,
                icon: CONCEPT_ICONS.calendar,
                tooltip: `Back to ${NAMES.calendar}`,
                onSelect: () => openDestination({ id: 'calendar' }),
              },
              {
                id: 'meetings',
                label: NAMES.meetings,
                icon: CONCEPT_ICONS.meetings,
                ...(isMeeting && { onSelect: showMeetingList }),
              },
              ...(isMeeting
                ? [{ id: 'meeting', label: meetingTitle, icon: CONCEPT_ICONS.meetings }]
                : []),
            ]}
          />
          <MeetingsHost />
        </>
      )}
    </StudioShell>
  );
};
