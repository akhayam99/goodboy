import type { FolderWriter } from './folderWriter';

type Params = {
  readonly writer: FolderWriter | null;
};

const SOMEONE = 'Something else writes in this folder now. Try again in a moment.';

export const busyLineOf = ({ writer }: Params): string =>
  writer === null ? SOMEONE : `${writer.name} works in this folder. Stop it or wait.`;

export class FolderBusyError extends Error {
  readonly writer: FolderWriter | null;

  constructor({ writer }: Params) {
    super(busyLineOf({ writer }));
    this.name = 'FolderBusyError';
    this.writer = writer;
  }
}
