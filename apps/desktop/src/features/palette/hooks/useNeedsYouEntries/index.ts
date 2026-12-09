import { useMemo } from 'react';
import {
  EMPTY_ARRAY,
  useAppStore,
  useCurrentSession,
  useCurrentWorkspace,
} from '../../../../store';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { stageInfoOf } from '../../../../store/slices/session-view/stageInfoOf';
import { attentionPlace } from '../../../session/attentionPlace';
import { needsYouEntries } from '../../sources/needsYouEntries';
import type { PaletteEntry } from '../../types';

const NEEDS_YOU_LIMIT = 3;

type Params = {
  readonly isScoped: boolean;
};

export const useNeedsYouEntries = ({ isScoped }: Params): ReadonlyArray<PaletteEntry> => {
  const workspace = useCurrentWorkspace();
  const current = useCurrentSession();
  const { needsYou } = useNowSessions({});
  const navigate = useAppStore((state) => state.navigate);
  const currentId = current?.id ?? null;

  return useMemo(() => {
    if (workspace === null || isScoped) {
      return EMPTY_ARRAY;
    }
    const state = useAppStore.getState();
    return needsYouEntries({
      items: needsYou
        .filter((session) => session.id !== currentId)
        .slice(0, NEEDS_YOU_LIMIT)
        .map((session) => ({ session, info: stageInfoOf(state, session) })),
      open: ({ sessionId, attention: reason }) =>
        navigate({ to: attentionPlace({ state: useAppStore.getState(), sessionId, reason }) }),
    });
  }, [needsYou, navigate, workspace, currentId, isScoped]);
};
