import type { FolderWriter } from './folderWriter';
import { FolderBusyError } from './folderBusyError';

type Params = {
  readonly error: unknown;
};

export const writerInError = ({ error }: Params): FolderWriter | null => {
  if (error instanceof FolderBusyError) {
    return error.writer;
  }
  return error instanceof Error && error.cause !== undefined
    ? writerInError({ error: error.cause })
    : null;
};
