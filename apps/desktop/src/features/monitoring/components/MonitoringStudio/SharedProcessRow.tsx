import type { ReactNode } from 'react';
import { ChevronRight } from '@goodboy/ui/icons';
import { ICON_SIZE, ROW_HOVER, Tooltip, cn } from '@goodboy/ui';
import type { MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import { processFoldKey } from '../../../../store/slices/monitoring-view/processFoldKey';
import { useMonitoringFold } from '../../hooks/useMonitoringFold';
import { portListText } from '../../portListText';
import type { PortLayer } from '../../../actions/kinds/port';
import { MetricCells } from './MetricCells';
import { OwnerCell } from './OwnerCell';
import { isPortColumnShown } from './isPortColumnShown';
import { PORT_GRIDS } from './portGrid';
import { ProcessCell } from './ProcessCell';
import { usePortColumns } from './usePortColumns';
import { SharedProcessActions } from './SharedProcessActions';

type RenderParams = {
  readonly row: PortRow;
  readonly isNested: boolean;
};

type Props = {
  readonly layer: PortLayer;
  readonly pid: number;
  readonly rows: ReadonlyArray<PortRow>;
  readonly process: MonitorProcess | null;
  readonly now: number;
  readonly renderRow: (params: RenderParams) => ReactNode;
};

const PORTS_SHOWN = 1;

export const SharedProcessRow = ({ layer, pid, rows, process, now, renderRow }: Props) => {
  const { isOpen, toggle } = useMonitoringFold({
    foldKey: processFoldKey({ process, rest: `shared:${layer}:${pid}` }),
  });
  const columns = usePortColumns({});
  const first = rows[0];
  if (first === undefined) {
    return null;
  }
  const processName = first.processName ?? `Process ${pid}`;
  const ports = rows.map((row) => row.port);
  const portCount = new Set(ports).size;

  return (
    <li data-shared-pid={pid} className="flex flex-col">
      <div className={cn('group/row relative rounded-md', ROW_HOVER)}>
        <div className={cn(PORT_GRIDS[columns], 'min-h-8 text-meta')}>
          <ChevronRight
            size={ICON_SIZE.row}
            aria-hidden
            className={cn(
              'text-faint-foreground motion-safe:transition-transform',
              isOpen && 'rotate-90',
            )}
          />
          <Tooltip content={portListText({ ports, max: ports.length })}>
            <span
              className={cn(
                'min-w-0 truncate tabular-nums text-foreground',
                isPortColumnShown({ columns, column: 'label' }) && 'col-span-2',
              )}
            >
              {portListText({ ports, max: PORTS_SHOWN })}
            </span>
          </Tooltip>
          <OwnerCell row={first} />
          <ProcessCell
            name={processName}
            pid={pid}
            toggleLabel={`${isOpen ? 'Hide' : 'Show'} ${portCount} ports of ${processName}`}
            isOpen={isOpen}
            onToggle={toggle}
          />
          <MetricCells process={process} now={now} />
          <SharedProcessActions row={first} layer={layer} />
        </div>
      </div>
      {isOpen ? (
        <ul className="flex flex-col">{rows.map((row) => renderRow({ row, isNested: true }))}</ul>
      ) : null}
    </li>
  );
};
