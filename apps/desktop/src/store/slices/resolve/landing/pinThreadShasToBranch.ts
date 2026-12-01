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
    const shas = rows.find((row) => row.threadId === threadId)?.commitShas ?? [];
    if (shas.length === 0) {
      continue;
    }
    const kept: Array<string> = [];
    let hasUnreachable = false;
    for (const sha of shas) {
      const isOnBranch = await worktreeIsAncestor({ worktreePath, sha, head: 'HEAD' }).catch(
        () => false,
      );
      if (isOnBranch) {
        kept.push(sha);
        continue;
      }
      hasUnreachable = true;
    }
    if (hasUnreachable) {
      await setResolveThreadCommitShas({
        db,
        sessionId,
        threadId,
        commitShas: kept.includes(landedSha) ? kept : [...kept, landedSha],
      });
    }
  }
};
