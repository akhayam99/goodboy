import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { DAY_MS } from '../../retentionOf';

export const useMeetingsLoad = (): void => {
  const loadMeetings = useAppStore((state) => state.loadMeetings);
  const runMeetingsSweep = useAppStore((state) => state.runMeetingsSweep);
  useEffect(() => {
    const stopSweeping = startPoll({
      run: () => void runMeetingsSweep({ now: Date.now() }),
      everyMs: DAY_MS,
      gate: 'visible',
      isImmediate: true,
    });
    const reload = (): void => void loadMeetings({ now: Date.now() });
    window.addEventListener('focus', reload);
    return () => {
      stopSweeping();
      window.removeEventListener('focus', reload);
    };
  }, [loadMeetings, runMeetingsSweep]);
};
