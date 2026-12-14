import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly sessionId: string | null;
};

type CountOf = typeof import('../../../../monitoring/sessionMonitorCountOf').sessionMonitorCountOf;

export const useSessionMonitorCount = ({ sessionId }: Params): number => {
  const [countOf, setCountOf] = useState<CountOf | null>(null);
  useEffect(() => {
    let isCurrent = true;
    void import('../../../../monitoring/sessionMonitorCountOf').then((module) => {
      if (isCurrent) {
        setCountOf(() => module.sessionMonitorCountOf);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, []);
  return useAppStore((state) => (countOf === null ? 0 : countOf({ state, sessionId })));
};
