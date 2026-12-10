import { useMonitoringFold } from '../../hooks/useMonitoringFold';
import type { MonitorItem } from '../../monitorItem';
import { GroupHeader } from './GroupHeader';
import { MonitorItemRow } from './MonitorItemRow';

type Props = {
  readonly items: ReadonlyArray<MonitorItem>;
  readonly now: number;
  readonly idleCounts: ReadonlyMap<number, number>;
  readonly isForcedOpen: boolean;
};

export const OutsideGroup = ({ items, now, idleCounts, isForcedOpen }: Props) => {
  const fold = useMonitoringFold({ foldKey: 'outside' });
  const isOpen = fold.isOpen || isForcedOpen;
  const cpuPercent = items.reduce((sum, item) => sum + (item.cpuPercent ?? 0), 0);
  const memoryBytes = items.reduce((sum, item) => sum + item.memoryBytes, 0);

  return (
    <section aria-label="Outside Goodboy" className="flex flex-col">
      <GroupHeader
        title="Outside Goodboy"
        where={`${items.length} ${items.length === 1 ? 'process' : 'processes'} listening on this Mac`}
        cpuPercent={cpuPercent}
        memoryBytes={memoryBytes}
        isOpen={isOpen}
        onToggle={fold.toggle}
      />
      {isOpen ? (
        <ul className="flex flex-col">
          {items.map((item) => (
            <MonitorItemRow key={item.key} item={item} now={now} idleCounts={idleCounts} />
          ))}
        </ul>
      ) : null}
    </section>
  );
};
