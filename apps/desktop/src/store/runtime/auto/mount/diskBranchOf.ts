import type { SessionMountView } from '@goodboy/types';

type BranchParams = {
  readonly worktreePath: string;
};

type BranchReader = (params: BranchParams) => Promise<string | null>;

type Params = {
  readonly view: Pick<SessionMountView, 'worktreePath' | 'isAttached'>;
  readonly readBranch: BranchReader;
};

export const diskBranchOf = ({ view, readBranch }: Params): Promise<string | null> => {
  if (view.worktreePath === null || !view.isAttached) {
    return Promise.resolve(null);
  }
  return readBranch({ worktreePath: view.worktreePath }).then(
    (branch) => (branch === '' ? null : branch),
    () => null,
  );
};
