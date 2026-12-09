import { MONITORING_ALERT_THRESHOLDS, type MonitorProcess } from '@goodboy/core/monitoring';

type KeyParams = {
  readonly process: MonitorProcess;
};

export const hotStreakKeyOf = ({ process }: KeyParams): string =>
  `${process.pid}:${process.birthId ?? ''}`;

type Params = {
  readonly previous: Readonly<Record<string, number>>;
  readonly processes: ReadonlyArray<MonitorProcess>;
};

export const hotStreaksOf = ({ previous, processes }: Params): Readonly<Record<string, number>> => {
  const next: Record<string, number> = {};
  for (const process of processes) {
    const key = hotStreakKeyOf({ process });
    const instant = process.cpuInstantPercent;
    if (instant == null) {
      const held = previous[key];
      if (held !== undefined) {
        next[key] = held;
      }
      continue;
    }
    if (instant >= MONITORING_ALERT_THRESHOLDS.hotCpuPercent) {
      next[key] = (previous[key] ?? 0) + 1;
    }
  }
  return next;
};
