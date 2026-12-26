import type { DrawnLine } from './commandLine';
import { drawnLinesOf } from './drawnLinesOf';
import type { ChangedLine } from './editChangesOf';

type Params = {
  readonly lines: ReadonlyArray<ChangedLine>;
  readonly columns: number;
};

export const drawnChangesOf = ({ lines, columns }: Params): ReadonlyArray<DrawnLine> =>
  lines.flatMap((line) =>
    drawnLinesOf({ text: line.text, columns }).map((row) => ({ ...row, change: line.kind })),
  );
