import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { AgentId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { endedLeadIdsOf } from '../../../store/slices/work/endedLeadIdsOf';
import type { WorkLead } from '../../../store/slices/work/state';

type Params = {
  readonly leads: ReadonlyArray<WorkLead>;
};

export const useEndedLeadIds = ({ leads }: Params): ReadonlySet<AgentId> => {
  const ids = useAppStore(useShallow((state) => endedLeadIdsOf({ state, leads })));
  return useMemo(() => new Set(ids), [ids]);
};
