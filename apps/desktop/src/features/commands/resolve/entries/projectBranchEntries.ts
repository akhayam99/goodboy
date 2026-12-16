import { listedProjectBranches } from '../../../storage/branches/listedProjectBranches';
import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const projectBranchEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  listedProjectBranches({ state, now: Date.now() }).map(({ key, project, entry }): IndexEntry => ({
    value: key,
    label: entry.branch.name,
    secondary: [project.name],
    detail: project.name,
    sessionId: entry.owner.kind === 'session' ? entry.owner.sessionId : null,
    projectId: project.id,
    activityAt: (entry.branch.lastCommitAt ?? 0) * 1000,
  }));
