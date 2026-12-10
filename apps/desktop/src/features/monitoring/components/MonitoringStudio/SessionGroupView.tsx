import { useMonitoringFold } from '../../hooks/useMonitoringFold';
import type { SessionGroup } from '../../monitorItem';
import { GroupHeader } from './GroupHeader';
import { GroupMenu } from './GroupMenu';
import { MonitorItemRow } from './MonitorItemRow';

type Props = {
  readonly group: SessionGroup;
  readonly now: number;
  readonly idleCounts: ReadonlyMap<number, number>;
};

export const SessionGroupView = ({ group, now, idleCounts }: Props) => {
  const fold = useMonitoringFold({ foldKey: `group-closed:${group.key}` });
  const isOpen = !fold.isOpen;

  return (
    <section aria-label={group.title} className="flex flex-col">
      <GroupHeader
        title={group.title}
        where={group.where}
        cpuPercent={group.cpuPercent}
        memoryBytes={group.memoryBytes}
        diskBytes={group.diskBytes}
        isOpen={isOpen}
        onToggle={fold.toggle}
        menu={<GroupMenu group={group} />}
      />
      {isOpen ? (
        <ul className="flex flex-col">
          {group.items.map((item) => (
            <MonitorItemRow key={item.key} item={item} now={now} idleCounts={idleCounts} />
          ))}
        </ul>
      ) : null}
    </section>
  );
};
