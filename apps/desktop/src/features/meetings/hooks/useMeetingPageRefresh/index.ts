import { useEffect } from 'react';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { transcribeEvents } from '../../../../shared/speechModel/transcribeEvents';

type Params = {
  readonly meetingId: MeetingId;
};

export const useMeetingPageRefresh = ({ meetingId }: Params): void => {
  const loadMeetingPage = useAppStore((state) => state.loadMeetingPage);
  useEffect(() => {
    const reload = (): void => void loadMeetingPage({ meetingId });
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [loadMeetingPage, meetingId]);
  useEffect(() => {
    let isStopped = false;
    let unlisten: (() => void) | null = null;
    void transcribeEvents
      .speakers({ onMatched: () => void loadMeetingPage({ meetingId }) })
      .then((stop) => {
        if (isStopped) {
          stop();
          return;
        }
        unlisten = stop;
      });
    return () => {
      isStopped = true;
      unlisten?.();
    };
  }, [loadMeetingPage, meetingId]);
};
