import type { ProjectId } from '@goodboy/types';
import type { BranchScanEntry } from '../../../store/slices/branch-cleanup';
import { classifyBranchScan } from '../../storage/branches/classifyBranchScan';
import { isSafeVerdict } from '../../storage/branches/classifyBranch';

type Params = {
  readonly projectIds: ReadonlyArray<ProjectId>;
  readonly scans: Readonly<Record<ProjectId, BranchScanEntry>>;
  readonly now: number;
};

export type BranchesToClean = Readonly<{
  safeCount: number;
  needsLookCount: number;
  scannedCount: number;
  isScanning: boolean;
  failedCount: number;
}>;

export const branchesToCleanOf = ({ projectIds, scans, now }: Params): BranchesToClean => {
  const entries = projectIds.map((id) => scans[id]);
  const classified = entries.flatMap((scan) => classifyBranchScan({ scan, now }));
  return {
    safeCount: classified.filter((entry) => isSafeVerdict(entry.verdict)).length,
    needsLookCount: classified.filter((entry) => entry.verdict === 'needs-look').length,
    scannedCount: entries.filter((scan) => scan?.status === 'ready').length,
    isScanning: entries.some((scan) => scan === undefined || scan.status === 'loading'),
    failedCount: entries.filter((scan) => scan?.status === 'failed').length,
  };
};
