import type { FolderHolder } from '@goodboy/types';

type Params = {
  readonly holder: FolderHolder;
};

export const folderHolderLineOf = ({ holder }: Params): string =>
  holder.isDisconnected
    ? `stays in ${holder.workspaceName}, which is disconnected`
    : `stays in ${holder.workspaceName}`;
