import { EmptyLine, PaneShell, ScrollFade } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { StudioDetail } from '../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../shared/utils/names';
import { useMeetingsLoad } from '../hooks/useMeetingsLoad';
import { MeetingRow } from './MeetingRow';

const EMPTY_LINE = 'No meeting holds notes, a transcript or a report yet.';
const SUBTITLE = 'Every meeting with notes, a transcript or a report, in every workspace.';

export const MeetingsPage = () => {
  useMeetingsLoad();
  const list = useAppStore((state) => state.meetingsList);
  const viewMeeting = useAppStore((state) => state.viewMeeting);
  const isLoaded = list !== null;

  return (
    <StudioDetail>
      <PaneShell page="calendarMeeting" scroll="self" title={NAMES.meetings} meta={SUBTITLE}>
        <ScrollFade className="min-h-0 flex-1" fadeSize={16}>
          <div data-meetings-page="" className="flex min-w-0 flex-col gap-4 pb-6">
            {isLoaded && list.length === 0 ? <EmptyLine>{EMPTY_LINE}</EmptyLine> : null}
            {isLoaded && list.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {list.map((state) => (
                  <li key={state.meeting.id}>
                    <MeetingRow
                      state={state}
                      onOpen={() =>
                        void viewMeeting({ meetingId: state.meeting.id, now: Date.now() })
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </ScrollFade>
      </PaneShell>
    </StudioDetail>
  );
};
