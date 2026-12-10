import { describe, expect, it } from 'vitest';
import { brandId, type ProjectId, type SessionId } from '@goodboy/types';
import type { LedgerRow, MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import type { MonitorItem } from './monitorItem';
import { monitorItemsOf } from './monitorItemsOf';
import type { OwnedMount } from './ownedMountsOf';
import { sessionGroupsOf } from './sessionGroupsOf';

const MOUNT_A: OwnedMount = {
  mountId: 'm-a',
  sessionId: 's-a',
  workspaceId: 'w',
  projectId: 'p1',
  worktreePath: '/mock/harborline/payments-api',
  branch: 'hl/refund-rounding',
  isLive: true,
};

const MOUNT_B: OwnedMount = {
  mountId: 'm-b',
  sessionId: 's-b',
  workspaceId: 'w',
  projectId: 'p1',
  worktreePath: '/mock/harborline/ledger-core',
  branch: 'hl/audit-rail',
  isLive: true,
};

type ProcessParams = {
  readonly pid: number;
  readonly cpu: number;
  readonly memoryBytes?: number;
  readonly startedAt?: number;
};

const processOf = ({
  pid,
  cpu,
  memoryBytes = 1_000,
  startedAt = 0,
}: ProcessParams): MonitorProcess => ({
  pid,
  ppid: 1,
  pgid: pid,
  name: 'node',
  cwd: null,
  startedAt,
  cpuPercent: cpu,
  cpuInstantPercent: cpu,
  rssBytes: memoryBytes,
  uid: 501,
  argsMasked: 'node',
});

type RowParams = {
  readonly port: number;
  readonly pid: number;
  readonly label?: string | null;
  readonly spawnId?: string;
};

const rowOf = ({ port, pid, label = null, spawnId }: RowParams): PortRow => ({
  key: `${port}`,
  port,
  address: null,
  pid,
  processName: 'node',
  state: 'listening',
  owner:
    spawnId === undefined
      ? { kind: 'worktree', sessionId: 's-a', worktreePath: MOUNT_A.worktreePath, projectId: 'p1' }
      : {
          kind: 'script',
          spawnId,
          ledgerKind: 'script',
          sessionId: 's-a',
          worktreePath: MOUNT_A.worktreePath,
          projectId: 'p1',
        },
  projectId: 'p1',
  label,
  source: null,
  isWatched: false,
});

const PROCESSES = new Map([
  [10, processOf({ pid: 10, cpu: 3, memoryBytes: 500, startedAt: 100 })],
  [11, processOf({ pid: 11, cpu: 70, memoryBytes: 900, startedAt: 200 })],
  [12, processOf({ pid: 12, cpu: 20, memoryBytes: 2_000, startedAt: 300 })],
  [13, processOf({ pid: 13, cpu: 1, startedAt: 50 })],
]);

const LEDGER: ReadonlyMap<string, LedgerRow> = new Map();

const itemsOf = (): ReadonlyArray<MonitorItem> =>
  monitorItemsOf({
    ports: [
      rowOf({ port: 3000, pid: 10, label: 'web dev server', spawnId: 'sp1' }),
      rowOf({ port: 3001, pid: 10 }),
      rowOf({ port: 4000, pid: 11 }),
      {
        ...rowOf({ port: 5000, pid: 13 }),
        owner: { kind: 'external', name: 'ControlCenter' },
        processName: 'ControlCenter',
      },
    ],
    started: [],
    processOf: (pid) => (pid === null ? null : (PROCESSES.get(pid) ?? null)),
    ledgerBySpawn: LEDGER,
    mounts: [MOUNT_A, MOUNT_B],
  });

type DiskParams = {
  readonly path: string;
};

const diskOf = ({ path }: DiskParams): number | null =>
  path === MOUNT_A.worktreePath ? 4_096 : null;

describe('monitorItemsOf', () => {
  it('makes one item per process, holding all of its ports', () => {
    const items = itemsOf();
    expect(items.map((item) => item.pid).sort()).toEqual([10, 11, 13]);
    const web = items.find((item) => item.pid === 10);
    expect(web?.ports.map((row) => row.port)).toEqual([3000, 3001]);
    expect(web?.name).toBe('web dev server');
    expect(web?.kind).toBe('script');
    expect(web?.spawnId).toBe('sp1');
    expect(web?.cpuPercent).toBe(3);
  });

  it('keeps a process outside any worktree without a mount', () => {
    const outside = itemsOf().find((item) => item.pid === 13);
    expect(outside?.mount).toBeNull();
  });
});

describe('sessionGroupsOf', () => {
  const sessions = [
    { id: brandId<SessionId>({ value: 's-a' }), goal: 'Round refunds to the cent' },
    { id: brandId<SessionId>({ value: 's-b' }), goal: 'Audit rail' },
  ];
  const projects = [{ id: brandId<ProjectId>({ value: 'p1' }), name: 'Harborline' }];

  it('files each process under its worktree and the rest outside', () => {
    const { groups, outside } = sessionGroupsOf({
      items: itemsOf(),
      sessions,
      projects,
      diskOf,
      sort: 'cpu',
    });
    expect(groups).toHaveLength(1);
    expect(groups[0]?.title).toBe('Round refunds to the cent');
    expect(groups[0]?.where).toBe('Harborline · hl/refund-rounding');
    expect(groups[0]?.diskBytes).toBe(4_096);
    expect(groups[0]?.cpuPercent).toBe(73);
    expect(groups[0]?.memoryBytes).toBe(1_400);
    expect(outside.map((item) => item.pid)).toEqual([13]);
  });

  it('sorts the groups and the rows by the one sort', () => {
    const run = (sort: 'cpu' | 'memory' | 'new' | 'name') =>
      sessionGroupsOf({
        items: itemsOf(),
        sessions,
        projects,
        diskOf: () => null,
        sort,
      }).groups[0]?.items.map((item) => item.pid);
    expect(run('cpu')).toEqual([11, 10]);
    expect(run('memory')).toEqual([11, 10]);
    expect(run('new')).toEqual([11, 10]);
    expect(run('name')).toEqual([11, 10]);
  });

  it('falls back to the branch when the session has no goal on hand', () => {
    const { groups } = sessionGroupsOf({
      items: itemsOf(),
      sessions: [],
      projects: [],
      diskOf: () => null,
      sort: 'cpu',
    });
    expect(groups[0]?.title).toBe('hl/refund-rounding');
    expect(groups[0]?.where).toBe('hl/refund-rounding');
  });
});
