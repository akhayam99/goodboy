import { useAppStore } from '../../../store';
import { MeetingPage } from './MeetingPage';
import { MeetingsPage } from './MeetingsPage';

export const MeetingsHost = () => {
  const view = useAppStore((state) => state.meetingsView);
  if (view.kind === 'list') {
    return <MeetingsPage />;
  }
  if (view.kind === 'meeting') {
    return <MeetingPage key={view.meetingId} meetingId={view.meetingId} />;
  }
  return null;
};
