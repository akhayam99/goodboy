import { useEffect } from 'react';
import { useAppStore } from '../../../../store';

export const useMeetingsLoad = (): void => {
  const loadMeetings = useAppStore((state) => state.loadMeetings);
  useEffect(() => {
    const reload = (): void => void loadMeetings({ now: Date.now() });
    reload();
    window.addEventListener('focus', reload);
    return () => {
      window.removeEventListener('focus', reload);
    };
  }, [loadMeetings]);
};
