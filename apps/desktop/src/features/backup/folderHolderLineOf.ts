import type { FolderHolder } from '@goodboy/types';

type Params = {
  readonly holder: FolderHolder;
};

export const folderHolderLineOf = ({ holder }: Params): string => {
  if (holder.isRemoved) {
    return `was removed from ${holder.workspaceName} and stays out`;
  }
  return holder.isDisconnected
    ? `stays in ${holder.workspaceName}, which is disconnected`
    : `stays in ${holder.workspaceName}`;
};
