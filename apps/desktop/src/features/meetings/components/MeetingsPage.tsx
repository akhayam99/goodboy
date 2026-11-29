import { EmptyLine, Notice, PaneShell, ScrollFade } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { StudioDetail } from '../../../shared/components/StudioShell/StudioDetail';
import { countNoun } from '../../../shared/utils/countNoun';
import { NAMES } from '../../../shared/utils/names';
import { useMeetingsLoad } from '../hooks/useMeetingsLoad';
import { MeetingRow } from './MeetingRow';

const EMPTY_LINE = 'No meeting holds notes, a transcript or a report yet.';
const SUBTITLE = 'Every meeting with notes, a transcript or a report, in every workspace.';

export const MeetingsPage = () => {
  useMeetingsLoad();
  const list = useAppStore((state) => state.meetingsList);
  const warningCount = useAppStore((state) => state.meetingsWarnings.length);
  const viewMeeting = useAppStore((state) => state.viewMeeting);
  const isLoaded = list !== null;

  return (
    <StudioDetail>
      <PaneShell page="calendarMeeting" scroll="self" title={NAMES.meetings} meta={SUBTITLE}>
        <ScrollFade className="min-h-0 flex-1" fadeSize={16}>
          <div data-meetings-page="" className="flex min-w-0 flex-col gap-4 pb-6">
            {warningCount > 0 ? (
              <Notice
                tone="warning"
                placement="inline"
                title={`${countNoun({ count: warningCount, one: 'transcript' })} will be deleted within a week`}
                body="Turn on Keep this transcript on a meeting to save it."
              />
            ) : null}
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
