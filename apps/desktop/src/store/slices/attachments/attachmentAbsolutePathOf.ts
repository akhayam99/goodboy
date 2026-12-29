import { attachmentDirOf } from './attachmentDirOf';
import { childPathOf } from '../../../shared/utils/nativePath/childPathOf';

type Params = {
  readonly relPath: string;
  readonly worktreeDir: string | null;
  readonly scratchDir: string | null;
};

export const attachmentAbsolutePathOf = ({
  relPath,
  worktreeDir,
  scratchDir,
}: Params): string | null => {
  const dir = attachmentDirOf({ relPath, worktreeDir, scratchDir });
  if (dir == null) {
    return null;
  }
  return childPathOf({ folder: dir, relPath });
};
