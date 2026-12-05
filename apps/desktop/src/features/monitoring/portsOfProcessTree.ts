import type { MonitorSnapshot } from '@goodboy/core/monitoring';
import { listenersOfProcessTree } from './listenersOfProcessTree';

type Params = {
  readonly snapshot: MonitorSnapshot | null;
  readonly rootPid: number;
};

export const portsOfProcessTree = ({ snapshot, rootPid }: Params): ReadonlyArray<number> => [
  ...new Set(listenersOfProcessTree({ snapshot, rootPid }).map((listener) => listener.port)),
];
