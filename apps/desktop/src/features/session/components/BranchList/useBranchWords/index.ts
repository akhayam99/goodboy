import { useShallow } from 'zustand/react/shallow';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { failingChecksOf } from '../../../../branch/checks/failingChecksOf';
import { hasOpenRebaseStopOf } from '../../../../branch/hasOpenRebaseStopOf';
import type { BoardRow } from '../../../central/board/boardTypes';
import { branchRowOf, type BranchRow } from '../../../central/board/branchRowOf';
import type { BranchEntry } from '../../../central/branches/branchStoryOf';
import { useOverlapCaution } from '../useOverlapCaution';

type Params = {
  readonly sessionId: SessionId;
  readonly row: BoardRow;
  readonly entry: BranchEntry;
};

const NO_CHECKS: ReadonlyArray<string> = [];

export const useBranchWords = ({ sessionId, row, entry }: Params): BranchRow => {
  const mountId = brandId<MountId>({ value: entry.fact.mountId });
  const request = entry.fact.request;
  const failingChecks = useAppStore(
    useShallow((state) =>
      entry.story.state !== 'checks-failing' || request === null
        ? NO_CHECKS
        : (failingChecksOf({ state, sessionId, mountId, prNumber: request.number })?.checks.map(
            (check) => check.name,
          ) ?? NO_CHECKS),
    ),
  );
  const isRebaseStopped = useAppStore((state) =>
    hasOpenRebaseStopOf({ state, sessionId, mountId }),
  );
  const caution = useOverlapCaution({ mountId, isSettled: row.isSettled });
  return branchRowOf({
    row,
    entry,
    isRebaseStopped,
    failingChecks,
    overlap:
      caution === null ? null : { fileCount: caution.fileCount, otherName: caution.otherBranch },
  });
};
