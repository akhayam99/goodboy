import { useEffect } from 'react';
import { useAppStore } from '../../../store';
import { MeetingPage } from './MeetingPage';
import { MeetingsPage } from './MeetingsPage';

export const MeetingsHost = () => {
  const view = useAppStore((state) => state.meetingsView);
  const target = useAppStore((state) =>
    state.appStudio?.kind === 'calendarMeeting' ? (state.appStudio.meetingId ?? null) : undefined,
  );

  useEffect(() => {
    if (target === undefined) {
      return;
    }
    const { meetingsView, viewMeeting, showMeetingList } = useAppStore.getState();
    if (target === null) {
      if (meetingsView.kind !== 'list') {
        showMeetingList();
      }
      return;
    }
    if (meetingsView.kind === 'meeting' && meetingsView.meetingId === target) {
      if (useAppStore.getState().meetingPage?.meetingId !== target) {
        void viewMeeting({ meetingId: target, tab: meetingsView.tab });
      }
      return;
    }
    void viewMeeting({ meetingId: target });
  }, [target]);

  if (view.kind === 'list') {
    return <MeetingsPage />;
  }
  if (view.kind === 'meeting') {
    return <MeetingPage key={view.meetingId} meetingId={view.meetingId} initialTab={view.tab} />;
  }
  return null;
};
