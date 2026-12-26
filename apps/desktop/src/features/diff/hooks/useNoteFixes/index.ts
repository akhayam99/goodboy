import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { useBranchNotes } from '../../../resolve/notes/useBranchNotes';
import { useFixLandings } from '../useFixLandings';
import { noteFixesOf, type NoteFix } from '../../lib/noteFixes';

type Params = {
  readonly sessionId: SessionId;
};

export const useNoteFixes = ({ sessionId }: Params): ReadonlyArray<NoteFix> => {
  const { onBranch: notes } = useBranchNotes({ sessionId, scope: 'displayed' });
  const entries = useAppStore((s) => s.sessionResolveQueueItems[sessionId] ?? EMPTY_ARRAY);
  const attempts = useAppStore((s) => s.sessionResolveAttempts[sessionId] ?? EMPTY_ARRAY);
  const landings = useFixLandings({ sessionId });
  return useMemo(
    () => noteFixesOf({ notes, entries, attempts, landings }),
    [attempts, entries, landings, notes],
  );
};
