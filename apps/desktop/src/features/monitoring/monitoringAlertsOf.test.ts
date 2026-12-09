import { describe, expect, it } from 'vitest';
import type { MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import type { MonitorItem } from './monitorItem';
import { monitoringAlertsOf } from './monitoringAlertsOf';

const GB = 1024 * 1024 * 1024;

type ItemParams = {
  readonly pid: number;
  readonly name: string;
  readonly cpu?: number;
  readonly memoryBytes?: number;
};

const itemOf = ({ pid, name, cpu = 1, memoryBytes = 100 }: ItemParams): MonitorItem => {
  const process: MonitorProcess = {
    pid,
    ppid: 1,
    pgid: pid,
    name,
    cwd: '/mock/harborline/payments-api',
    startedAt: 0,
    birthId: 'b',
    cpuPercent: cpu,
    cpuInstantPercent: cpu,
    rssBytes: memoryBytes,
    uid: 501,
    argsMasked: name,
  };
  return {
    key: `pid:${pid}`,
    pid,
    name,
    processName: name,
    kind: 'server',
    ports: [],
    started: null,
    process,
    cpuPercent: cpu,
    memoryBytes,
    startedAt: 0,
    mount: null,
    spawnId: null,
  };
};

const NONE = {
  streaks: {},
  stuckPids: new Set<number>(),
  downPins: [],
  conflicts: [],
} as const;

describe('monitoringAlertsOf', () => {
  it('says nothing when nothing is wrong', () => {
    expect(monitoringAlertsOf({ ...NONE, items: [itemOf({ pid: 1, name: 'web' })] })).toEqual([]);
  });

  it('flags a process that stayed hot for 36 readings, with its minutes', () => {
    const items = [itemOf({ pid: 7, name: 'web dev server', cpu: 92 })];
    const short = monitoringAlertsOf({ ...NONE, items, streaks: { '7:b': 35 } });
    expect(short).toEqual([]);
    const alerts = monitoringAlertsOf({ ...NONE, items, streaks: { '7:b': 36 } });
    expect(alerts).toEqual([
      { kind: 'hot', key: 'hot:7', pid: 7, name: 'web dev server', cpuPercent: 92, minutes: 3 },
    ]);
  });

  it('flags a process over 2 GB of memory', () => {
    const items = [
      itemOf({ pid: 8, name: 'build', memoryBytes: 2 * GB - 1 }),
      itemOf({ pid: 9, name: 'indexer', memoryBytes: 2 * GB }),
    ];
    const alerts = monitoringAlertsOf({ ...NONE, items });
    expect(alerts.map((alert) => alert.key)).toEqual(['memory:9']);
  });

  it('flags a stuck process, a fallen pin and a port in conflict', () => {
    const items = [itemOf({ pid: 4, name: 'agent' })];
    const conflict = { port: 5432, collision: { others: 2 } } as PortRow;
    const alerts = monitoringAlertsOf({
      ...NONE,
      items,
      stuckPids: new Set([4]),
      downPins: [5005],
      conflicts: [conflict],
    });
    expect(alerts.map((alert) => alert.kind)).toEqual(['stuck', 'conflict', 'pin-down']);
  });

  it('puts the hottest first, so the worst is the first alert', () => {
    const items = [
      itemOf({ pid: 1, name: 'a', cpu: 85, memoryBytes: 3 * GB }),
      itemOf({ pid: 2, name: 'b', cpu: 99 }),
    ];
    const alerts = monitoringAlertsOf({
      ...NONE,
      items,
      streaks: { '1:b': 40, '2:b': 40 },
    });
    expect(alerts.map((alert) => alert.key)).toEqual(['hot:2', 'hot:1', 'memory:1']);
  });
});
