import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, useCurrentWorkspace } from '../../../../store';
import { liveSessionIdsOf } from '../../../../store/runtime/live-work/liveSessionIdsOf';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { stopWorkLabelOf } from '../../../session/stopWorkLabelOf';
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
  const label = useAppStore((state) => stopWorkLabelOf({ state, workspaceId: workspace?.id }));
  return useMemo(
    () =>
      stopEverythingEntries({
        label,
        workspaceName,
        stop: () =>
          stopEverything({
            getState: useAppStore.getState,
            sessionIds,
            showToast,
          }),
      }),
    [label, sessionIds, showToast, workspaceName],
  );
};
