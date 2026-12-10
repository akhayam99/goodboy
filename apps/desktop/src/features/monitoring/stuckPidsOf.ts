import type { MonitorItem } from './monitorItem';
import { isStuck } from './stuckProcesses';

type Params = {
  readonly items: ReadonlyArray<MonitorItem>;
  readonly now: number;
  readonly idleCounts: ReadonlyMap<number, number>;
};

export const stuckPidsOf = ({ items, now, idleCounts }: Params): ReadonlySet<number> =>
  new Set(
    items.flatMap((item) =>
      item.started !== null &&
      isStuck({
        kind: item.started.kind,
        pid: item.pid,
        startedAt: item.started.startedAt,
        now,
        idleCounts,
      })
        ? [item.pid]
        : [],
    ),
  );
