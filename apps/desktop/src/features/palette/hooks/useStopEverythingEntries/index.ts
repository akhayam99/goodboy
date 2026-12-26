import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, useCurrentWorkspace } from '../../../../store';
import { liveAgentCountIn } from '../../../../store/runtime/live-work/liveAgentCountIn';
import { liveSessionIdsOf } from '../../../../store/runtime/live-work/liveSessionIdsOf';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { stopEverything } from '../../../session/stopEverything';
import { stopEverythingEntries } from '../../sources/stopEverythingEntries';
import type { PaletteEntry } from '../../types';

type Params = Record<never, never>;

export const useStopEverythingEntries = ({}: Params): ReadonlyArray<PaletteEntry> => {
  const workspace = useCurrentWorkspace();
  const workspaceName = workspace?.name ?? '';
  const showToast = useShowToast();
  const sessionIds = useAppStore(
    useShallow((state) => liveSessionIdsOf({ state, workspaceId: workspace?.id })),
  );
  const count = useAppStore((state) => liveAgentCountIn({ state, sessionIds }));
  return useMemo(
    () =>
      stopEverythingEntries({
        count,
        workspaceName,
        stop: () =>
          stopEverything({
            getState: useAppStore.getState,
            sessionIds,
            showToast,
          }),
      }),
    [count, sessionIds, showToast, workspaceName],
  );
};
