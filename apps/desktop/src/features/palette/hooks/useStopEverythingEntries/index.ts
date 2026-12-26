import { useMemo } from 'react';
import { useAppStore, useCurrentWorkspace } from '../../../../store';
import { liveAgentCountIn } from '../../../../store/runtime/live-work/liveAgentCountIn';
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
  const sessionIds = useMemo(() => running.map(({ id }) => id), [running]);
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
