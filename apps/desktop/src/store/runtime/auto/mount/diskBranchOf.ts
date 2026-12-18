import type { SessionMountView } from '@goodboy/types';

type StatusParams = {
  readonly worktreePath: string;
};

type StatusReader = (params: StatusParams) => Promise<Readonly<{ branch: string | null }>>;

type Params = {
  readonly view: Pick<SessionMountView, 'worktreePath' | 'isAttached'>;
  readonly readStatus: StatusReader;
};

type StatusBranchParams = {
  readonly branch: string | null;
};

const branchOfStatus = ({ branch }: StatusBranchParams): string | null =>
  branch === '' ? null : branch;

export const diskBranchOf = ({ view, readStatus }: Params): Promise<string | null> => {
  if (view.worktreePath === null || !view.isAttached) {
    return Promise.resolve(null);
  }
  return readStatus({ worktreePath: view.worktreePath }).then(branchOfStatus, () => null);
};
