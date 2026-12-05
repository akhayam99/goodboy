import type { MonitorListener, MonitorSnapshot } from '@goodboy/core/monitoring';

type Params = {
  readonly snapshot: MonitorSnapshot | null;
  readonly rootPid: number;
};

type TreeParams = {
  readonly pid: number;
};

const MAX_DEPTH = 64;

export const listenersOfProcessTree = ({
  snapshot,
  rootPid,
}: Params): ReadonlyArray<MonitorListener> => {
  if (snapshot === null) {
    return [];
  }
  const parents = new Map<number, number>();
  for (const process of snapshot.processes) {
    parents.set(process.pid, process.ppid);
  }
  const isInTree = ({ pid }: TreeParams): boolean => {
    let current: number | undefined = pid;
    for (let depth = 0; depth < MAX_DEPTH && current !== undefined; depth += 1) {
      if (current === rootPid) {
        return true;
      }
      current = parents.get(current);
    }
    return false;
  };
  return snapshot.listeners
    .filter((listener) => isInTree({ pid: listener.pid }))
    .sort((left, right) => left.port - right.port);
};
