import { useMemo } from 'react';
import type { AgentId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { openPermissionAsksOf, type OpenPermissionAsk } from '../../openPermissionAsksOf';
import { sameAsksOf } from '../../sameAsksOf';

type Params = {
  readonly item: OpenPermissionAsk;
  readonly agentId: AgentId | null;
};

export const useSameAsks = ({ item, agentId }: Params): ReadonlyArray<OpenPermissionAsk> => {
  const events = useAppStore((state) =>
    agentId === null ? undefined : state.transcripts[agentId],
  );
  const turnState = useAppStore((state) =>
    agentId === null ? undefined : state.agentTurnState[agentId],
  );
  return useMemo(
    () =>
      sameAsksOf({
        asks: openPermissionAsksOf({ events: events ?? EMPTY_ARRAY, turnState }),
        item,
      }),
    [events, item, turnState],
  );
};
