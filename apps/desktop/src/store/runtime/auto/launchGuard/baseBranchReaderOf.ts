import type { AppStore } from '../../../store';
import { selectMountBaseBranch } from '../../../slices/project-mounts/selectors';
import type { BaseBranchParams, HostChangeReaders } from './readHostChanges';

type DefaultBranchParams = {
  readonly repoPath: string;
};

export type DefaultBranchReader = (params: DefaultBranchParams) => Promise<string | null>;

type Params = {
  readonly getState: () => AppStore;
  readonly defaultBranchOf: DefaultBranchReader;
};

export const baseBranchReaderOf =
  ({ getState, defaultBranchOf }: Params): HostChangeReaders['baseBranchOf'] =>
  async ({ sessionId, worktreePath }: BaseBranchParams) => {
    const chosen = selectMountBaseBranch({ state: getState(), sessionId, path: worktreePath });
    if (chosen !== null && chosen !== '') {
      return chosen;
    }
    return defaultBranchOf({ repoPath: worktreePath });
  };
