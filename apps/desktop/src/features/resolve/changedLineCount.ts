import type { FileDiff } from '@goodboy/types';

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
};

export const OPEN_CHANGE_LINE_LIMIT = 40;

export const changedLineCount = ({ files }: Params): number =>
  files.reduce((total, file) => total + file.additions + file.deletions, 0);
