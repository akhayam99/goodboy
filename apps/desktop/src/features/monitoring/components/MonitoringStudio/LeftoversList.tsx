import { Button, FitRow, StatusDot, useFitColumns } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { formatUptime } from '../../formatUptime';
import type { LeftoverRow } from '../../leftoverRows';
import { MONITOR_COLUMNS } from './monitorColumns';

type Props = {
  readonly rows: ReadonlyArray<LeftoverRow>;
  readonly now: number;
};

const FILLED = ['icon', 'name', 'up'];

export const LeftoversList = ({ rows, now }: Props) => {
  const stopLeftovers = useAppStore((state) => state.stopLeftovers);
  const fit = useFitColumns({});
  const pids = rows.flatMap((row) => row.pids);
  const isStopping = useAppStore((state) =>
    pids.some((pid) => state.monitorStopping[pid] === 'stopping'),
  );
  const blanks = MONITOR_COLUMNS.filter(
    (column) => !FILLED.includes(column.key) && fit.shown.has(column.key),
  );

  return (
    <div role="group" aria-label="Leftover processes" className="flex flex-col gap-tight">
      <div className="flex items-center justify-between gap-tight px-2">
        <h3 className="flex items-center gap-tight text-meta text-foreground">
          Leftover processes
          {rows.length > 1 ? (
            <span className="text-meta tabular-nums text-faint-foreground">{rows.length}</span>
          ) : null}
        </h3>
        <Button
          size="xs"
          variant="secondary"
          disabled={isStopping}
          onClick={() => void stopLeftovers({ pids })}
        >
          {isStopping ? 'Stopping' : 'Stop old processes'}
        </Button>
      </div>
      <ul className="flex flex-col">
        {rows.map((row) => (
          <li key={row.spawnId} data-leftover-row={row.spawnId}>
            <FitRow minHeight={40} className="text-meta">
              <StatusDot tone="warning" size="md" />
              <span className="flex min-w-0 flex-col">
                <span className="min-w-0 truncate text-ui text-foreground">{row.name}</span>
                <span className="min-w-0 truncate text-faint-foreground">{row.startedBy}</span>
              </span>
              {fit.shown.has('up') ? (
                <span className="text-right tabular-nums text-muted-foreground">
                  {formatUptime({ startedAt: row.startedAt, now })}
                </span>
              ) : null}
              {blanks.map((column) => (
                <span key={column.key} />
              ))}
            </FitRow>
          </li>
        ))}
      </ul>
    </div>
  );
};
