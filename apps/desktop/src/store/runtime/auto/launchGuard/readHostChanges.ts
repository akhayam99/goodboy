import { pathsOfPatch } from '@goodboy/core/auto';
import type { DiffRangeParams } from '../../../../features/worktree/worktree';
import type { DiffFromMergeBaseParams } from '../../../../features/worktree/worktreeDiffFromMergeBase';
import type { AutoPorts, HostChanges, ReadHostChangesParams } from '../ports';
import type { RemoteHeadReaders } from '../readRemoteHead';
import { patchFromBase } from './patchFromBase';

export type BaseBranchParams = Pick<ReadHostChangesParams, 'sessionId' | 'worktreePath'>;

export type HostChangeReaders = Readonly<{
  baseBranchOf: (params: BaseBranchParams) => Promise<string | null>;
  remoteHeadOf: RemoteHeadReaders['remoteHeadOf'];
  diffRange: (params: DiffRangeParams) => Promise<string>;
  diffFromMergeBase: (params: DiffFromMergeBaseParams) => Promise<string>;
}>;

type Params = {
  readonly readers: HostChangeReaders;
};

type PatchParams = {
  readonly patch: string;
};

const changesOf = ({ patch }: PatchParams): HostChanges => ({
  paths: pathsOfPatch({ patch }),
  patch,
});

export const readHostChanges =
  ({ readers }: Params): AutoPorts['readHostChanges'] =>
  async ({ sessionId, worktreePath, branch, head }: ReadHostChangesParams) => {
    const params = { sessionId, worktreePath, branch, head };
    const hostHead = await readers.remoteHeadOf({ worktreePath, branch });
    if (hostHead === null || hostHead === '') {
      return changesOf({ patch: await patchFromBase({ readers, params }) });
    }
    if (hostHead === head) {
      return changesOf({ patch: '' });
    }
    const patch = await readers
      .diffRange({ worktreePath, base: hostHead, head })
      .catch(() => patchFromBase({ readers, params }));
    return changesOf({ patch });
  };
