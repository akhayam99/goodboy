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

const PROCESS_SCOPE = 'Servers and runs';

export const MonitoringSummary = ({ totals, cpuHistory, memoryHistory, sort, onSort }: Props) => (
  <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-tight">
    <SummaryCell
      label="CPU"
      caption={PROCESS_SCOPE}
      value={formatCpu({ percent: totals.cpuPercent })}
      trend={cpuHistory}
      isActive={sort === 'cpu'}
      onSelect={() => onSort('cpu')}
    />
    <SummaryCell
      label="Memory"
      caption={PROCESS_SCOPE}
      value={formatMemory({ bytes: totals.memoryBytes })}
      trend={memoryHistory}
      isActive={sort === 'memory'}
      onSelect={() => onSort('memory')}
    />
    <SummaryCell
      label="Worktrees on disk"
      caption="Session folders"
      value={totals.diskBytes === null ? '-' : formatMemory({ bytes: totals.diskBytes })}
    />
    <SummaryCell label="Ports in use" value={String(totals.portsInUse)} caption="On this Mac" />
  </div>
);
