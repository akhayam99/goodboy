import { Button, EmptyLine, ICON_SIZE, Notice } from '@goodboy/ui';
import { ChevronLeft } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { countNoun } from '../../../shared/utils/countNoun';
import { useMeetingsLoad } from '../hooks/useMeetingsLoad';
import { MeetingRow } from './MeetingRow';

const EMPTY_LINE = 'No meeting holds notes, a transcript or a report yet.';

export const MeetingsPage = () => {
  useMeetingsLoad();
  const list = useAppStore((state) => state.meetingsList);
  const warningCount = useAppStore((state) => state.meetingsWarnings.length);
  const openMeeting = useAppStore((state) => state.openMeeting);
  const closeMeetings = useAppStore((state) => state.closeMeetings);

  return (
    <div data-meetings-page="" className="flex min-w-0 flex-col gap-4">
      <header className="flex min-w-0 flex-col gap-1">
        <Button size="xs" variant="quiet" className="self-start" onClick={closeMeetings}>
          <ChevronLeft size={ICON_SIZE.control} aria-hidden />
          Calendar
        </Button>
        <h2 className="text-heading text-foreground">Meetings</h2>
        <p className="text-meta text-muted-foreground">
          Every meeting with notes, a transcript or a report, in every workspace.
        </p>
      </header>
      {warningCount > 0 ? (
        <Notice
          tone="warning"
          placement="inline"
          title={`${countNoun({ count: warningCount, one: 'transcript' })} will be deleted within a week`}
          body="Turn on Keep this transcript on a meeting to save it."
        />
      ) : null}
      {list?.length === 0 ? <EmptyLine>{EMPTY_LINE}</EmptyLine> : null}
      {list !== null && list.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {list.map((state) => (
            <li key={state.meeting.id}>
              <MeetingRow
                state={state}
                onOpen={() => void openMeeting({ meetingId: state.meeting.id, now: Date.now() })}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
