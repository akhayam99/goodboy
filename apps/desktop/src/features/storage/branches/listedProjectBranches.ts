import type { Project } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { branchSelectKey } from '../components/BranchesSection/branchSelectKey';
import { classifyBranchScan } from './classifyBranchScan';
import { isListedBranch, type ClassifiedBranch } from './classifyBranch';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

export type ListedProjectBranch = {
  readonly key: string;
  readonly project: Project;
  readonly entry: ClassifiedBranch;
};

export const listedProjectBranches = ({ state, now }: Params): ReadonlyArray<ListedProjectBranch> =>
  state.projects
    .filter((project) => project.kind === 'repo' && project.disconnectedAt === undefined)
    .flatMap((project) =>
      classifyBranchScan({ scan: state.branchScans[project.id], now })
        .filter((entry) => isListedBranch({ entry }))
        .map((entry) => ({
          key: branchSelectKey({ projectId: project.id, branch: entry.branch.name }),
          project,
          entry,
        })),
    );
