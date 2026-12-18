import type { SessionMountView } from '@goodboy/types';

type StatusParams = {
  readonly worktreePath: string;
};

type StatusReader = (params: StatusParams) => Promise<Readonly<{ branch: string | null }>>;

type Params = {
  readonly view: Pick<SessionMountView, 'worktreePath' | 'isAttached'>;
  readonly readStatus: StatusReader;
};

export const diskBranchOf = async ({ view, readStatus }: Params): Promise<string | null> => {
  if (view.worktreePath === null || !view.isAttached) {
    return null;
  }
  try {
    const status = await readStatus({ worktreePath: view.worktreePath });
    return status.branch === '' ? null : status.branch;
  } catch {
    return null;
  }
};
