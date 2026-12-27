import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { RunRowMark } from './RunRowMark';

type Props = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

const MAX_RINGS = 6;

export const RunRings = ({ rows }: Props) =>
  rows.length > MAX_RINGS ? null : (
    <span aria-hidden data-run-rings="" className="flex shrink-0 items-center gap-1">
      {rows.map((row) => (
        <RunRowMark key={row.key} row={row} size="small" />
      ))}
    </span>
  );
