import type { AutoPorts, ReadReviewPatchParams } from '../ports';
import type { HostChangeReaders } from './readHostChanges';

type Params = {
  readonly readers: Pick<HostChangeReaders, 'baseBranchOf' | 'diffFromMergeBase'>;
};

const REVIEW_HEAD = 'HEAD';

export const readReviewPatch =
  ({ readers }: Params): AutoPorts['readReviewPatch'] =>
  async ({ sessionId, worktreePath }: ReadReviewPatchParams) => {
    const base = await readers.baseBranchOf({ sessionId, worktreePath });
    if (base === null) {
      return null;
    }
    return readers
      .diffFromMergeBase({ worktreePath, base: `origin/${base}`, head: REVIEW_HEAD })
      .catch(() => readers.diffFromMergeBase({ worktreePath, base, head: REVIEW_HEAD }));
  };
