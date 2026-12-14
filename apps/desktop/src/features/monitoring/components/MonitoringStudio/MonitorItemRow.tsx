import { useContext, useMemo } from 'react';
import {
  FitRow,
  ICON_SIZE,
  ROW_HOVER,
  Reveal,
  RowMarkSwap,
  SelectionCheckbox,
  StatusDot,
  Tooltip,
  cn,
  useFitColumns,
} from '@goodboy/ui';
import { portAnchorKey } from '../../../actions/portAnchorKey';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useAppStore } from '../../../../store';
import { processFoldKey } from '../../../../store/slices/monitoring-view/processFoldKey';
import { formatCpu } from '../../formatCpu';
import { formatMemory } from '../../formatMemory';
import { formatUptime } from '../../formatUptime';
import { useMonitoringFold } from '../../hooks/useMonitoringFold';
import { useRowRequests } from '../../hooks/useRowRequests';
import { itemTargetOf } from '../../itemTargetOf';
import type { MonitorItem } from '../../monitorItem';
import { MONITOR_KIND_ICONS, MONITOR_KIND_WORDS } from '../../monitorKindIcons';
import { isStuck } from '../../stuckProcesses';
import { CommandLine } from './CommandLine';
import { ForceStopStrip } from './ForceStopStrip';
import { MonitorItemActions } from './MonitorItemActions';
import { MonitorItemName } from './MonitorItemName';
import { MonitorSelectionContext } from './monitorSelectionContext';
import { PendingStopLine } from './PendingStopLine';

type Props = {
  readonly item: MonitorItem;
  readonly now: number;
  readonly idleCounts: ReadonlyMap<number, number>;
};

const VALUE = 'text-right tabular-nums text-muted-foreground';

export const MonitorItemRow = ({ item, now, idleCounts }: Props) => {
  const fit = useFitColumns({});
  const selection = useContext(MonitorSelectionContext);
  const pending = useAppStore((state) => state.monitorPendingStops[item.pid]);
  const target = useMemo(() => itemTargetOf({ item }), [item]);
  const menu = useObjectMenuTrigger({ target, anchorKey: portAnchorKey({ target }) });
  const command = useMonitoringFold({
    foldKey: processFoldKey({ process: item.process, rest: `command:${item.key}` }),
  });
  const Icon = MONITOR_KIND_ICONS[item.kind];
  const canOpen = item.process !== null;
  const isTwoLine = !fit.shown.has('up');
  const isSelected = selection?.selected.has(item.pid) === true;
  const isStuckNow =
    item.started !== null &&
    isStuck({
      kind: item.started.kind,
      pid: item.pid,
      startedAt: item.started.startedAt,
      now,
      idleCounts,
    });
  const hasCollision = item.ports.some((row) => row.collision !== undefined);

  const requests = useRowRequests({
    pid: item.pid,
    isCommandOpen: command.isOpen,
    onShowCommand: command.toggle,
  });

  const kindMark = (
    <span
      role="img"
      aria-label={MONITOR_KIND_WORDS[item.kind]}
      className="flex justify-center text-faint-foreground"
    >
      <Icon size={ICON_SIZE.row} aria-hidden />
    </span>
  );

  if (pending !== undefined) {
    return (
      <li
        data-monitor-row={item.pid}
        className="flex min-h-8 items-center gap-tight rounded-md px-2 text-meta"
      >
        <span className="flex w-6 justify-center">{kindMark}</span>
        <PendingStopLine stop={pending} hasStopNow={fit.shown.has('stop')} />
      </li>
    );
  }

  return (
    <li
      data-monitor-row={item.pid}
      data-started-row={item.started?.spawnId}
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      className={cn(
        'group/row group/select-row relative flex flex-col rounded-md',
        canOpen && ROW_HOVER,
      )}
    >
      <FitRow minHeight={isTwoLine ? 40 : 32} className="text-meta">
        {selection === null || item.kind === 'agent' ? (
          kindMark
        ) : (
          <RowMarkSwap
            isChecked={isSelected}
            mark={kindMark}
            control={
              <SelectionCheckbox
                checked={isSelected}
                label={`Select ${item.name}`}
                onToggle={() => selection.toggle({ pid: item.pid })}
              />
            }
          />
        )}
        <div className="flex min-w-0 items-center gap-tight">
          <MonitorItemName
            item={item}
            now={now}
            isTwoLine={isTwoLine}
            toggleLabel={
              canOpen ? (command.isOpen ? 'Hide command line' : 'Show command line') : undefined
            }
            isOpen={command.isOpen}
            onToggle={canOpen ? command.toggle : undefined}
          />
          {hasCollision ? (
            <StatusDot tone="warning" size="md" role="status" ariaLabel="Collision" />
          ) : null}
          {isStuckNow ? <span className="shrink-0 text-meta text-warning">Looks stuck</span> : null}
        </div>
        {fit.shown.has('up') ? (
          <span className={VALUE}>
            {item.startedAt === null ? '' : formatUptime({ startedAt: item.startedAt, now })}
          </span>
        ) : null}
        {fit.shown.has('cpu') ? (
          <span className={VALUE}>
            {item.cpuPercent === null ? '' : formatCpu({ percent: item.cpuPercent })}
          </span>
        ) : null}
        {fit.shown.has('memory') ? (
          <span className={VALUE}>{formatMemory({ bytes: item.memoryBytes })}</span>
        ) : null}
        {fit.shown.has('command') ? (
          <Tooltip
            content={item.process?.argsMasked ?? ''}
            isSuppressed={(item.process?.argsMasked ?? '') === ''}
          >
            <span className="min-w-0 truncate text-code text-faint-foreground">
              {item.process?.argsMasked ?? ''}
            </span>
          </Tooltip>
        ) : null}
        <MonitorItemActions target={target} />
      </FitRow>
      {item.process === null ? null : (
        <Reveal open={command.isOpen}>
          <CommandLine args={item.process.argsMasked} />
        </Reveal>
      )}
      {requests.isForceOpen ? (
        <ForceStopStrip pid={item.pid} name={item.name} onClose={requests.closeForce} />
      ) : null}
    </li>
  );
};
