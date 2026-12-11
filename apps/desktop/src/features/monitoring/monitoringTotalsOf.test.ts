import { describe, expect, it } from 'vitest';
import type { MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import { monitoringTotalsOf } from './monitoringTotalsOf';
import { portsInUseOf } from './portsInUseOf';

type ProcessParams = {
  readonly pid: number;
  readonly cpu: number;
  readonly instant?: number;
  readonly memoryBytes: number;
};

const processOf = ({ pid, cpu, instant, memoryBytes }: ProcessParams): MonitorProcess => ({
  pid,
  ppid: 1,
  pgid: pid,
  name: 'node',
  cwd: null,
  startedAt: 0,
  cpuPercent: cpu,
  ...(instant !== undefined && { cpuInstantPercent: instant }),
  rssBytes: memoryBytes,
  uid: 501,
  argsMasked: 'node',
});

type RowParams = {
  readonly port: number;
  readonly state: PortRow['state'];
};

const rowOf = ({ port, state }: RowParams): PortRow => ({
  key: `${port}`,
  port,
  address: null,
  pid: null,
  processName: null,
  state,
  owner: null,
  projectId: null,
  label: null,
  source: null,
  isWatched: false,
});

describe('monitoringTotalsOf', () => {
  it('counts a listening port once and ignores free ones', () => {
    const rows = [
      rowOf({ port: 3000, state: 'listening' }),
      rowOf({ port: 3000, state: 'listening' }),
      rowOf({ port: 5432, state: 'free' }),
    ];
    expect(portsInUseOf({ rows })).toBe(1);
  });

  it('adds the instant cpu, the memory, the processes, the ports and the disk once', () => {
    const totals = monitoringTotalsOf({
      processes: [
        processOf({ pid: 1, cpu: 50, instant: 10, memoryBytes: 1_000 }),
        processOf({ pid: 2, cpu: 4, memoryBytes: 500 }),
      ],
      rows: [rowOf({ port: 3000, state: 'listening' }), rowOf({ port: 3001, state: 'listening' })],
      worktreePaths: ['/mock/a', '/mock/b', '/mock/a'],
      diskOf: ({ path }) => (path === '/mock/a' ? 4_096 : null),
    });
    expect(totals).toEqual({
      cpuPercent: 14,
      memoryBytes: 1_500,
      processCount: 2,
      portsInUse: 2,
      diskBytes: 4_096,
    });
  });
});
