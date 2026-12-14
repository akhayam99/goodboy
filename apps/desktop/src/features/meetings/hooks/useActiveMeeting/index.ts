import { useEffect, useState } from 'react';
import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useCallChipRecorderStore } from '../../../calendar/chip/callChipRecorderStore';
import { isRecorderActive } from '../../../calendar/chip/isRecorderActive';

export const useActiveMeeting = (): Meeting | null => {
  const meetingKey = useCallChipRecorderStore(({ snapshot }) =>
    snapshot !== null && isRecorderActive({ snapshot }) ? snapshot.meetingKey : null,
  );
  const readMeetingById = useAppStore((state) => state.readMeetingById);
  const [found, setFound] = useState<Meeting | null>(null);

  useEffect(() => {
    if (meetingKey === null) {
      setFound(null);
      return;
    }
    let isStale = false;
    readMeetingById({ meetingId: brandId<MeetingId>({ value: meetingKey }) })
      .then((meeting) => {
        if (!isStale) {
          setFound(meeting);
        }
      })
      .catch(() => {
        if (!isStale) {
          setFound(null);
        }
      });
    return () => {
      isStale = true;
    };
  }, [meetingKey, readMeetingById]);

  return meetingKey !== null && found?.id === meetingKey ? found : null;
};
