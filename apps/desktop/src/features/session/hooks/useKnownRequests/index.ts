import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useSessionMountHosts } from '../../../../shared/hooks/useSessionMountHosts';
import { knownRequestsOf } from '../../work/knownRequestsOf';
import type { KnownRequest } from '../../work/workResultsOf';

type Params = {
  readonly sessionId: SessionId;
};

export const useKnownRequests = ({ sessionId }: Params): ReadonlyArray<KnownRequest> => {
  const hosts = useSessionMountHosts({ sessionId });
  const own = useAppStore((state) => state.sessionGithub[sessionId]?.pr ?? null);
  return useMemo(() => knownRequestsOf({ hosts, own }), [hosts, own]);
};
