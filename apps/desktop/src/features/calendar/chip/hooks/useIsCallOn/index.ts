import { useEffect, useState } from 'react';
import type { ChipCall } from '../../callChipTypes';
import { useCallPresenceStore } from '../../callPresenceStore';
import { isAdHocMeetingOf } from '../../isAdHocMeetingOf';
import { isCallStillOn } from '../../isCallStillOn';

type Params = {
  readonly call: ChipCall | null;
};

export const useIsCallOn = ({ call }: Params): boolean => {
  const presence = useCallPresenceStore((state) => state.snapshot);
  const [, setEndedAt] = useState(0);
  const end = call === null || isAdHocMeetingOf({ meeting: call.key }) ? null : call.end;

  useEffect(() => {
    if (end === null) {
      return;
    }
    const timer = setTimeout(() => setEndedAt(end), Math.max(0, end - Date.now()));
    return () => clearTimeout(timer);
  }, [end]);

  return call !== null && isCallStillOn({ call, presence, now: Date.now() });
};
