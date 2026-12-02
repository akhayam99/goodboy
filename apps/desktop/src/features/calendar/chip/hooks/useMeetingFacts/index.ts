import { useEffect, useState } from 'react';
import { readMeetingFacts, type MeetingFacts } from '../../readMeetingFacts';
import { reportChipError } from '../../reportChipError';

type Params = {
  readonly meetingKey: string | null;
};

type Known = Readonly<{
  meetingKey: string;
  facts: MeetingFacts;
}>;

type Facts = Readonly<{
  title: string;
  endAt: number | null;
  isAdHoc: boolean;
}>;

const FALLBACK: Facts = { title: 'This call', endAt: null, isAdHoc: false };

export const useMeetingFacts = ({ meetingKey }: Params): Facts => {
  const [known, setKnown] = useState<Known | null>(null);

  useEffect(() => {
    if (meetingKey === null) {
      return;
    }
    let isLive = true;
    readMeetingFacts({ meetingKey })
      .then((facts) => {
        if (isLive && facts !== null) {
          setKnown({ meetingKey, facts });
        }
      })
      .catch((error: unknown) => reportChipError({ title: "Couldn't read the meeting", error }));
    return () => {
      isLive = false;
    };
  }, [meetingKey]);

  return known !== null && known.meetingKey === meetingKey ? known.facts : FALLBACK;
};
