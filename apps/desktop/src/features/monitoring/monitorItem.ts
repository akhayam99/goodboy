import type { MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import type { OwnedMount } from './ownedMountsOf';
import type { StartedRow } from './startedByGoodboy';

export type MonitorItemKind = 'server' | 'script' | 'terminal' | 'agent' | 'process';

export type MonitorItem = {
  readonly key: string;
  readonly pid: number;
  readonly name: string;
  readonly processName: string;
  readonly kind: MonitorItemKind;
  readonly ports: ReadonlyArray<PortRow>;
  readonly started: StartedRow | null;
  readonly process: MonitorProcess | null;
  readonly cpuPercent: number | null;
  readonly memoryBytes: number;
  readonly startedAt: number | null;
  readonly mount: OwnedMount | null;
  readonly spawnId: string | null;
};

export type SessionGroup = {
  readonly key: string;
  readonly mount: OwnedMount;
  readonly sessionId: string;
  readonly title: string;
  readonly where: string;
  readonly items: ReadonlyArray<MonitorItem>;
  readonly cpuPercent: number;
  readonly memoryBytes: number;
  readonly diskBytes: number | null;
};

export type MonitorGroups = {
  readonly groups: ReadonlyArray<SessionGroup>;
  readonly outside: ReadonlyArray<MonitorItem>;
};

export type MonitorSort = 'cpu' | 'memory' | 'new' | 'name';
