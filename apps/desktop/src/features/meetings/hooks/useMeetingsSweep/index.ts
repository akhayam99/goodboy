import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { DAY_MS } from '../../retentionOf';

export const useMeetingsSweep = (): void => {
  const runMeetingsSweep = useAppStore((state) => state.runMeetingsSweep);
  useEffect(() => {
    const sweep = (): void => void runMeetingsSweep({ now: Date.now() });
    sweep();
    const timer = window.setInterval(sweep, DAY_MS);
    return () => window.clearInterval(timer);
  }, [runMeetingsSweep]);
};
