import type { ReactNode } from 'react';
import { ROW_HOVER, StatusDot, cn } from '@goodboy/ui';
import type { MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import type { PortLayer } from '../../../actions/kinds/port';
import { portAnchorKey } from '../../../actions/portAnchorKey';
import { processFoldKey } from '../../../../store/slices/monitoring-view/processFoldKey';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useMonitoringFold } from '../../hooks/useMonitoringFold';
import { usePortTarget } from '../../hooks/usePortTarget';
import { CommandLine } from './CommandLine';
import { MetricBlanks } from './MetricBlanks';
import { MetricCells } from './MetricCells';
import { isPortColumnShown } from './isPortColumnShown';
import { OwnerCell } from './OwnerCell';
import { PORT_GRIDS } from './portGrid';
import { PortRowActions } from './PortRowActions';
import { ProcessCell } from './ProcessCell';
import { usePortColumns } from './usePortColumns';

type Props = {
  readonly row: PortRow;
  readonly layer: PortLayer;
  readonly process: MonitorProcess | null;
  readonly now: number;
  readonly name: string;
  readonly nameSlot?: ReactNode;
  readonly isNested?: boolean;
};

export const PortRowView = ({
  row,
  layer,
  process,
  now,
  name,
  nameSlot,
  isNested = false,
}: Props) => {
  const command = useMonitoringFold({
    foldKey: processFoldKey({ process, rest: `command:${row.key}` }),
  });
  const target = usePortTarget({ row, layer });
  const menu = useObjectMenuTrigger({ target, anchorKey: portAnchorKey({ target }) });
  const hasCollision = row.collision !== undefined;
  const canOpen = process !== null && !isNested;
  const columns = usePortColumns({});
  const isLabelShown = isPortColumnShown({ columns, column: 'label' });

  return (
    <li
      data-port-row={row.port}
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      className={cn('group/row relative flex flex-col rounded-md', canOpen && ROW_HOVER)}
    >
      <div className={cn(PORT_GRIDS[columns], 'min-h-8 text-meta')}>
        {isNested ? null : hasCollision ? (
          <StatusDot tone="warning" size="md" role="status" ariaLabel="Collision" />
        ) : (
          <span aria-hidden />
        )}
        <span
          className={cn(
            'min-w-0 truncate tabular-nums',
            isNested ? 'col-span-2 pl-8 text-muted-foreground' : 'text-foreground',
          )}
        >
          :{row.port}
        </span>
        {isLabelShown
          ? (nameSlot ?? <span className="min-w-0 truncate text-muted-foreground">{name}</span>)
          : null}
        {!isLabelShown && nameSlot !== undefined ? (
          nameSlot
        ) : isNested ? (
          <span />
        ) : (
          <OwnerCell row={row} />
        )}
        {isNested ? (
          <span />
        ) : (
          <ProcessCell
            name={row.processName}
            pid={row.pid}
            toggleLabel={
              canOpen ? (command.isOpen ? 'Hide command line' : 'Show command line') : undefined
            }
            isOpen={command.isOpen}
            onToggle={canOpen ? command.toggle : undefined}
          />
        )}
        {isNested ? <MetricBlanks /> : <MetricCells process={process} now={now} />}
        <PortRowActions target={target} hasStop={!isNested} hasMenu />
        {command.isOpen && canOpen && process !== null ? (
          <CommandLine args={process.argsMasked} />
        ) : null}
      </div>
    </li>
  );
};
