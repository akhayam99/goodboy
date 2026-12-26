import type { DiffHunkLine, FileDiff } from '@goodboy/types';

type Params = {
  readonly file: FileDiff;
};

export type ChangedLine = {
  readonly line: DiffHunkLine;
  readonly number: number | null;
};

export const changedLinesOf = ({ file }: Params): ReadonlyArray<ReadonlyArray<ChangedLine>> => {
  const blocks: Array<ReadonlyArray<ChangedLine>> = [];
  for (const hunk of file.hunks) {
    let block: Array<ChangedLine> = [];
    for (const line of hunk.lines) {
      if (line.kind !== 'context') {
        block.push({ line, number: line.kind === 'del' ? line.oldLine : line.newLine });
        continue;
      }
      blocks.push(block);
      block = [];
    }
    blocks.push(block);
  }
  return blocks.filter((block) => block.length > 0);
};
