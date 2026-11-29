import { useEffect } from 'react';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Params = {
  readonly meetingId: MeetingId;
};

export const useMeetingPageRefresh = ({ meetingId }: Params): void => {
  const loadMeetingPage = useAppStore((state) => state.loadMeetingPage);
  useEffect(() => {
    const reload = (): void => void loadMeetingPage({ meetingId, now: Date.now() });
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [loadMeetingPage, meetingId]);
};
