import { useMemo } from 'react';
import { useAppStore, useCurrentWorkspace } from '../../../../store';
import { liveAgentsOf } from '../../../../store/runtime/live-work/liveAgentsOf';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { stopEverything } from '../../../session/stopEverything';
import { stopEverythingEntries } from '../../sources/stopEverythingEntries';
import type { PaletteEntry } from '../../types';

type Params = Record<never, never>;

export const useStopEverythingEntries = ({}: Params): ReadonlyArray<PaletteEntry> => {
  const workspaceName = useCurrentWorkspace()?.name ?? '';
  const { running } = useNowSessions({});
  const showToast = useShowToast();
  const count = useAppStore((state) =>
    running.reduce((sum, { id }) => sum + liveAgentsOf({ state, sessionId: id }).length, 0),
  );
  return useMemo(
    () =>
      stopEverythingEntries({
        count,
        workspaceName,
        stop: () =>
          stopEverything({
            getState: useAppStore.getState,
            sessionIds: running.map(({ id }) => id),
            showToast,
          }),
      }),
    [count, running, showToast, workspaceName],
  );
};
