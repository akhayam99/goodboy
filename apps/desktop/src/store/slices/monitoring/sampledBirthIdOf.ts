import type { MonitorSnapshot } from '@goodboy/core/monitoring';

type Params = {
  readonly snapshot: MonitorSnapshot | null;
  readonly pid: number;
};

export const sampledBirthIdOf = ({ snapshot, pid }: Params): string | null =>
  snapshot?.processes.find((process) => process.pid === pid)?.birthId ?? null;
