import type { Project } from '@goodboy/types';
import type { BranchScanEntry } from '../../../../store/slices/branch-cleanup';
import type { ClassifiedBranch } from '../../branches/classifyBranch';

export type BranchProjectGroup = {
  readonly project: Project;
  readonly entries: ReadonlyArray<ClassifiedBranch>;
  readonly scan: BranchScanEntry | undefined;
};
