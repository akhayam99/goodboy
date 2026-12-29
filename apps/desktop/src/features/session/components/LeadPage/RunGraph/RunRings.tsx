import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { RunRowMark } from './RunRowMark';
import { facesOf } from './facesOf';

type Props = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

export const RunRings = ({ rows }: Props) => (
  <span aria-hidden data-run-rings="" className="flex shrink-0 items-center gap-1">
    {facesOf({ rows }).map((row) => (
      <RunRowMark key={row.key} row={row} size="small" />
    ))}
  </span>
);
