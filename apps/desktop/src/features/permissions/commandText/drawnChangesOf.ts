import type { DrawnLine } from './commandLine';
import { drawnLinesOf } from './drawnLinesOf';
import type { ChangedLine } from './editChangesOf';

type Params = {
  readonly lines: ReadonlyArray<ChangedLine>;
  readonly columns: number;
};

export const drawnChangesOf = ({ lines, columns }: Params): ReadonlyArray<DrawnLine> =>
  lines.flatMap((line) =>
    (line.kind === 'note'
      ? [{ parts: [{ kind: 'text' as const, text: line.text }], isWrapped: false }]
      : drawnLinesOf({ text: line.text, columns })
    ).map((row) => ({ ...row, change: line.kind })),
  );
