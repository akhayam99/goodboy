import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { DAY_MS } from '../../retentionOf';

export const useMeetingsSweep = (): void => {
  const runMeetingsSweep = useAppStore((state) => state.runMeetingsSweep);
  useEffect(
    () =>
      startPoll({
        run: () => void runMeetingsSweep({ now: Date.now() }),
        everyMs: DAY_MS,
        gate: 'always',
        isImmediate: true,
      }),
    [runMeetingsSweep],
  );
};
