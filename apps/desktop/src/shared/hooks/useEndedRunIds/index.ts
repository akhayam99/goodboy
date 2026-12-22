import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { cachedEndedRunIdsOf } from '../../../store/slices/session-view/settle/cachedEndedRunIdsOf';

type Params = {
  readonly sessionId: SessionId;
};

export const useEndedRunIds = ({ sessionId }: Params): ReadonlySet<AgentId> => {
  const ids = useAppStore(useShallow((state) => cachedEndedRunIdsOf({ state, sessionId })));
  return useMemo(() => new Set(ids), [ids]);
};
