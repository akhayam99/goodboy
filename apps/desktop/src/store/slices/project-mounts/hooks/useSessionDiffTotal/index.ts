import { useEffect, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useSessionLastTurnFinishedAt } from '../../../agents/selectors';
import { queueMountDiff, type MountDiff } from '../../boardDiff/queueMountDiff';
import { useMountStatTargets } from '../useMountStatTargets';

type Params = {
  readonly sessionId: SessionId | null;
};

export const useSessionDiffTotal = ({ sessionId }: Params): MountDiff | null => {
  const targets = useMountStatTargets({ sessionId });
  const revision = String(useSessionLastTurnFinishedAt(sessionId));
  const [total, setTotal] = useState<MountDiff | null>(null);
  useEffect(() => {
    if (targets.length === 0) {
      setTotal(null);
      return;
    }
    let isStale = false;
    void Promise.all(targets.map((target) => queueMountDiff({ ...target, revision }))).then(
      (diffs) => {
        if (isStale) {
          return;
        }
        const read = diffs.filter((diff) => diff !== null);
        if (read.length < diffs.length) {
          setTotal(null);
          return;
        }
        const additions = read.reduce((sum, diff) => sum + diff.additions, 0);
        const deletions = read.reduce((sum, diff) => sum + diff.deletions, 0);
        setTotal(additions + deletions === 0 ? null : { additions, deletions });
      },
    );
    return () => {
      isStale = true;
    };
  }, [targets, revision]);
  return total;
};
