import type { DiffFromMergeBaseParams } from '../../../../features/worktree/worktreeDiffFromMergeBase';
import type { ReadHostChangesParams } from '../ports';

export type PatchFromBaseReaders = Readonly<{
  baseBranchOf: (
    params: Pick<ReadHostChangesParams, 'sessionId' | 'worktreePath'>,
  ) => Promise<string | null>;
  diffFromMergeBase: (params: DiffFromMergeBaseParams) => Promise<string>;
}>;

type PatchFromBaseParams = {
  readonly readers: PatchFromBaseReaders;
  readonly params: Pick<ReadHostChangesParams, 'sessionId' | 'worktreePath' | 'head'>;
};

const NO_BASE =
  'this mount has no base branch, so the files to push cannot be listed. Choose one for the folder in the workspace settings';

export const patchFromBase = async ({ readers, params }: PatchFromBaseParams): Promise<string> => {
  const { sessionId, worktreePath, head } = params;
  const base = await readers.baseBranchOf({ sessionId, worktreePath });
  if (base === null) {
    throw new Error(NO_BASE);
  }
  return readers
    .diffFromMergeBase({ worktreePath, base: `origin/${base}`, head })
    .catch(() => readers.diffFromMergeBase({ worktreePath, base, head }));
};
