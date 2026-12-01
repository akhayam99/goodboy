import { listResolveThreads, setResolveThreadCommitShas } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { worktreeIsAncestor } from '../../../../features/worktree/worktree';
import { tauriDatabase } from '../../../../shared/lib/db';

type LandedThread = {
  readonly threadId: string;
  readonly landedSha: string;
};

type Params = {
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly threads: ReadonlyArray<LandedThread>;
};

export const pinThreadShasToBranch = async ({
  sessionId,
  worktreePath,
  threads,
}: Params): Promise<void> => {
  const db = tauriDatabase;
  const rows = await listResolveThreads({ db, sessionId });
  for (const { threadId, landedSha } of threads) {
    const sha = rows.find((row) => row.threadId === threadId)?.commitShas?.at(-1);
    if (sha === undefined) {
      continue;
    }
    const isOnBranch = await worktreeIsAncestor({ worktreePath, sha, head: 'HEAD' }).catch(
      () => false,
    );
    if (!isOnBranch) {
      await setResolveThreadCommitShas({ db, sessionId, threadId, commitShas: [landedSha] });
    }
  }
};
