import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';
import { folderNameOf } from '../../../../shared/utils/nativePath/folderNameOf';

type Params = {
  readonly state: AppStore;
};

export const worktreeEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.storageFolders.map((folder): IndexEntry => {
    const name = folderNameOf({ path: folder.path });
    const repo = folderNameOf({ path: folder.repoRoot });
    return {
      value: folder.path,
      label: folder.branch === '' ? name : folder.branch,
      secondary: [name, repo, ...(folder.sessionGoal === null ? [] : [folder.sessionGoal])],
      detail: folder.path,
      sessionId: folder.sessionId,
      projectId: null,
      activityAt: folder.sessionActivityAt ?? 0,
    };
  });
