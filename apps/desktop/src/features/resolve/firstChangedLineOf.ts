import type { FileDiff } from '@goodboy/types';

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
};

export type ChangedLine = {
  readonly path: string;
  readonly line: number | null;
};

export const firstChangedLineOf = ({ files }: Params): ChangedLine | null => {
  const [file] = files;
  if (file === undefined) {
    return null;
  }
  const lines = file.hunks.flatMap((hunk) => hunk.lines);
  const added = lines.find((line) => line.kind === 'add' && line.newLine !== null);
  return { path: file.path, line: added?.newLine ?? file.hunks[0]?.newStart ?? null };
};
