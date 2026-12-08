import { EmptyLine, SkeletonText } from '@goodboy/ui';
import { useAppStore } from '../../store';
import { MeetingRow } from './components/MeetingRow';
import { useMeetingsLoad } from './hooks/useMeetingsLoad';
import { meetingTabOf } from './meetingTabOf';

const EMPTY_LINE = 'No meeting holds notes, a transcript or a report yet.';

export const MeetingsDrawerList = () => {
  useMeetingsLoad();
  const list = useAppStore((state) => state.meetingsList);
  const isLoaded = list !== null;

  if (!isLoaded) {
    return <SkeletonText lines={3} label="Reading your meetings" />;
  }
  if (list.length === 0) {
    return <EmptyLine>{EMPTY_LINE}</EmptyLine>;
  }
  return (
    <ul data-notes-meetings="" className="flex flex-col gap-1">
      {list.map((state) => (
        <li key={state.meeting.id}>
          <MeetingRow
            state={state}
            onOpen={() =>
              void useAppStore.getState().openMeetingDrawer({
                meetingId: state.meeting.id,
                tab: meetingTabOf({
                  startAt: state.meeting.startAt,
                  endAt: state.meeting.endAt,
                  now: Date.now(),
                }),
                fromEventId: null,
              })
            }
          />
        </li>
      ))}
    </ul>
  );
};
