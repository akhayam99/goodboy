import { MONITORING_ALERT_THRESHOLDS, type PortRow } from '@goodboy/core/monitoring';
import { hotStreakKeyOf } from '../../store/slices/monitoring/hotStreaks';
import type { MonitorItem } from './monitorItem';

const SECONDS_PER_READING = 5;

export type AlertSubject = Pick<
  MonitorItem,
  'pid' | 'name' | 'process' | 'cpuPercent' | 'memoryBytes'
>;

export type MonitoringAlert =
  | {
      readonly kind: 'hot';
      readonly key: string;
      readonly pid: number;
      readonly name: string;
      readonly cpuPercent: number;
      readonly minutes: number;
    }
  | {
      readonly kind: 'stuck';
      readonly key: string;
      readonly pid: number;
      readonly name: string;
    }
  | {
      readonly kind: 'memory';
      readonly key: string;
      readonly pid: number;
      readonly name: string;
      readonly bytes: number;
    }
  | {
      readonly kind: 'conflict';
      readonly key: string;
      readonly port: number;
      readonly others: number;
    }
  | {
      readonly kind: 'pin-down';
      readonly key: string;
      readonly port: number;
    };

type Params = {
  readonly items: ReadonlyArray<AlertSubject>;
  readonly streaks: Readonly<Record<string, number>>;
  readonly stuckPids: ReadonlySet<number>;
  readonly downPins: ReadonlyArray<number>;
  readonly conflicts: ReadonlyArray<Pick<PortRow, 'port' | 'collision'>>;
};

export const monitoringAlertsOf = ({
  items,
  streaks,
  stuckPids,
  downPins,
  conflicts,
}: Params): ReadonlyArray<MonitoringAlert> => {
  const hot: Array<Extract<MonitoringAlert, { readonly kind: 'hot' }>> = [];
  const stuck: MonitoringAlert[] = [];
  const memory: Array<Extract<MonitoringAlert, { readonly kind: 'memory' }>> = [];
  for (const item of items) {
    const streak =
      item.process === null ? 0 : (streaks[hotStreakKeyOf({ process: item.process })] ?? 0);
    if (streak >= MONITORING_ALERT_THRESHOLDS.hotReadings) {
      hot.push({
        kind: 'hot',
        key: `hot:${item.pid}`,
        pid: item.pid,
        name: item.name,
        cpuPercent: item.cpuPercent ?? 0,
        minutes: Math.floor((streak * SECONDS_PER_READING) / 60),
      });
    }
    if (stuckPids.has(item.pid)) {
      stuck.push({ kind: 'stuck', key: `stuck:${item.pid}`, pid: item.pid, name: item.name });
    }
    if (item.memoryBytes >= MONITORING_ALERT_THRESHOLDS.memoryBytes) {
      memory.push({
        kind: 'memory',
        key: `memory:${item.pid}`,
        pid: item.pid,
        name: item.name,
        bytes: item.memoryBytes,
      });
    }
  }
  return [
    ...hot.sort((a, b) => b.cpuPercent - a.cpuPercent),
    ...stuck,
    ...memory.sort((a, b) => b.bytes - a.bytes),
    ...conflicts.map((row): MonitoringAlert => ({
      kind: 'conflict',
      key: `conflict:${row.port}`,
      port: row.port,
      others: row.collision?.others ?? 0,
    })),
    ...downPins.map((port): MonitoringAlert => ({
      kind: 'pin-down',
      key: `pin-down:${port}`,
      port,
    })),
  ];
};
