import type { MountId } from '@goodboy/types';

type Params = {
  readonly mountId: MountId;
  readonly worktreePath: string;
};

export const rebaseMountLineFor = ({ mountId, worktreePath }: Params): string =>
  `- This rebase belongs to mount ${mountId} at ${worktreePath}. Run every git command there and never in a sibling mount.`;
