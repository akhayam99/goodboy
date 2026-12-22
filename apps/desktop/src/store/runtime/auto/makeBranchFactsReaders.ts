import type { CommitRangeParams } from '../../../features/worktree/worktree';
import type { RangeCommit } from '../../../features/worktree/rangeCommit';
import type { AppStore } from '../../store';
import type { BranchFactsReaders } from './branchFacts/readBranchFactsOf';
import { readMountRequest } from './branchFacts/readMountRequest';
import { readMountThreads } from './branchFacts/readMountThreads';
import type { HostChangeReaders } from './launchGuard/readHostChanges';

export type MakeBranchFactsReadersParams = Readonly<{
  getState: () => AppStore;
  baseBranchOf: HostChangeReaders['baseBranchOf'];
  commitRange: (params: CommitRangeParams) => Promise<ReadonlyArray<RangeCommit>>;
}>;

export const makeBranchFactsReaders = ({
  getState,
  baseBranchOf,
  commitRange,
}: MakeBranchFactsReadersParams): BranchFactsReaders => ({
  commits: async ({ sessionId, worktreePath }) => {
    const base = await baseBranchOf({ sessionId, worktreePath });
    if (base === null) {
      throw new Error('this mount has no base branch');
    }
    const range = await commitRange({ worktreePath, base: `origin/${base}`, head: 'HEAD' }).catch(
      () => commitRange({ worktreePath, base, head: 'HEAD' }),
    );
    return range.map((commit) => ({ sha: commit.sha, subject: commit.subject }));
  },
  request: ({ sessionId, mountId, worktreePath, branch }) =>
    readMountRequest({ getState, params: { sessionId, mountId, worktreePath, branch } }),
  threads: ({ params, request }) => readMountThreads({ getState, params, request }),
});
