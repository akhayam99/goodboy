import { EmptyLine, PaneShell } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { PageGuideButton } from '../../../features/help/PageGuideButton';
import { useStudioBack } from '../../../shared/hooks/useStudioBack';
import { openDestination } from '../../../shared/navigation/openDestination';
import { StudioDetail } from '../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../shared/utils/names';
import { useMeetingsLoad } from '../hooks/useMeetingsLoad';
import { MeetingRow } from './MeetingRow';

const EMPTY_LINE = 'No meeting notes yet.';
const SUBTITLE = 'Notes, transcripts and reports, from every workspace.';

export const MeetingsPage = () => {
  useMeetingsLoad();
  const back = useStudioBack({
    word: NAMES.calendar,
    onBack: () => openDestination({ id: 'calendar' }),
  });
  const list = useAppStore((state) => state.meetingsList);
  const viewMeeting = useAppStore((state) => state.viewMeeting);
  const isLoaded = list !== null;

  return (
    <StudioDetail>
      <PaneShell
        page="calendarMeeting"
        back={back}
        title={NAMES.meetings}
        meta={SUBTITLE}
        guide={<PageGuideButton />}
      >
        <div data-meetings-page="" className="flex min-w-0 flex-col gap-default">
          {isLoaded && list.length === 0 ? <EmptyLine>{EMPTY_LINE}</EmptyLine> : null}
          {isLoaded && list.length > 0 ? (
            <ul className="flex flex-col gap-tight">
              {list.map((state) => (
                <li key={state.meeting.id}>
                  <MeetingRow
                    state={state}
                    onOpen={() => void viewMeeting({ meetingId: state.meeting.id })}
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </PaneShell>
    </StudioDetail>
  );
};
