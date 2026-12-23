import type { SessionId } from '@goodboy/types';
import { raiseWorktreeFilesChanged } from '../../../shared/lib/worktreeFiles/raiseWorktreeFilesChanged';

type MountPath = {
  readonly worktreePath: string | null;
};

type Params = {
  readonly sessionId: SessionId;
  readonly workingDir: string;
  readonly mounts: Readonly<Record<string, ReadonlyArray<MountPath> | undefined>> | undefined;
};

export const raiseTurnWorktrees = ({ sessionId, workingDir, mounts }: Params): void => {
  const mounted = (mounts?.[sessionId] ?? []).flatMap(({ worktreePath }) =>
    worktreePath === null ? [] : [worktreePath],
  );
  raiseWorktreeFilesChanged({ worktreePaths: [workingDir, ...mounted] });
};
