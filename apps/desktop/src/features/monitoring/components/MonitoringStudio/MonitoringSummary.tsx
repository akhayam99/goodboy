import { formatCpu } from '../../formatCpu';
import { formatMemory } from '../../formatMemory';
import type { MonitorSort } from '../../monitorItem';
import type { MonitoringTotals } from '../../monitoringTotalsOf';
import { SummaryCell } from './SummaryCell';

type Props = {
  readonly totals: MonitoringTotals;
  readonly cpuHistory: ReadonlyArray<number>;
  readonly memoryHistory: ReadonlyArray<number>;
  readonly sort: MonitorSort;
  readonly onSort: (sort: MonitorSort) => void;
};

export const MonitoringSummary = ({ totals, cpuHistory, memoryHistory, sort, onSort }: Props) => (
  <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-tight">
    <SummaryCell
      label="CPU"
      value={formatCpu({ percent: totals.cpuPercent })}
      trend={cpuHistory}
      isActive={sort === 'cpu'}
      onSelect={() => onSort('cpu')}
    />
    <SummaryCell
      label="Memory"
      value={formatMemory({ bytes: totals.memoryBytes })}
      trend={memoryHistory}
      isActive={sort === 'memory'}
      onSelect={() => onSort('memory')}
    />
    <SummaryCell
      label="Disk"
      value={totals.diskBytes === null ? '-' : formatMemory({ bytes: totals.diskBytes })}
    />
    <SummaryCell label="Ports in use" value={String(totals.portsInUse)} />
  </div>
);
