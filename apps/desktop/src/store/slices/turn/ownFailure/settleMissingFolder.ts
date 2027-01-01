import type { MountId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { markWorktreeMissing } from '../../project-mounts/verify/markWorktreeMissing';
import type { GetFn } from '../types';
import type { TurnContext } from '../turnContext';
import { FolderGone } from './FolderGone';

type Params = Readonly<{
  get: GetFn;
  ctx: TurnContext;
}>;

export type MissingFolder = Readonly<{
  message: string;
  mountId: MountId | null;
  isCopy: boolean;
  isInPlace: boolean;
}>;

const COPY_MESSAGE = 'The working copy of this fix is gone. Retry makes a new one.';

type PathParams = Readonly<{
  path: string;
}>;

const baseNameOf = ({ path }: PathParams): string => {
  const parts = path.split(/[\\/]/).filter((part) => part !== '');
  return parts.at(-1) ?? path;
};

export const settleMissingFolder = async ({ get, ctx }: Params): Promise<MissingFolder> => {
  const { sessionId } = ctx.input;
  const { turnMountId, copyPath, workingDir } = ctx;
  const [folder] = ctx.inPlaceFolders;
  if (folder !== undefined) {
    const { message } = new FolderGone({ projectId: folder.id, name: folder.name });
    return { message, mountId: null, isCopy: false, isInPlace: true };
  }
  if (copyPath !== null || turnMountId === null) {
    return { message: COPY_MESSAGE, mountId: null, isCopy: copyPath !== null, isInPlace: false };
  }
  const name =
    (get().sessionMounts?.[sessionId] ?? []).find((view) => view.id === turnMountId)?.mountName ??
    baseNameOf({ path: workingDir });
  await markWorktreeMissing({
    sessionId,
    candidate: { id: turnMountId, worktreePath: workingDir },
  });
  await get()
    .loadSessionMounts({ sessionId })
    .catch((error: unknown) =>
      console.warn('reloading the mounts after a missing folder failed', formatError(error)),
    );
  return {
    message: `The folder of ${name} is gone. Reopen it, then retry.`,
    mountId: turnMountId,
    isCopy: false,
    isInPlace: false,
  };
};
