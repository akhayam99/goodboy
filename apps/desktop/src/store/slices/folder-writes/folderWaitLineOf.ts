import type { FolderWriter } from './folderWriter';

type Params = {
  readonly writer: FolderWriter;
};

export const folderWaitLineOf = ({ writer }: Params): string =>
  `Available when ${writer.name} finishes.`;
