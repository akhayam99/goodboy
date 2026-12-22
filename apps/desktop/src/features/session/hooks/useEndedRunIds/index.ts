import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { endedRunIdsOf } from '../../../../store/slices/session-view/settle/endedRunIdsOf';

type Params = {
  readonly sessionId: SessionId;
};

export const useEndedRunIds = ({ sessionId }: Params): ReadonlySet<AgentId> => {
  const ids = useAppStore(useShallow((state) => endedRunIdsOf({ state, sessionId })));
  return useMemo(() => new Set(ids), [ids]);
};
