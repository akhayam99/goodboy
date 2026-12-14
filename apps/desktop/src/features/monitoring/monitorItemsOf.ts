import {
  cpuNowOf,
  type LedgerKind,
  type LedgerRow,
  type MonitorProcess,
  type PortRow,
} from '@goodboy/core/monitoring';
import type { MonitorItem, MonitorItemKind } from './monitorItem';
import type { OwnedMount } from './ownedMountsOf';
import { portLabel } from './portLabel';
import { portMountOf } from './portMountOf';
import type { StartedRow } from './startedByGoodboy';

const KIND_OF_LEDGER: Readonly<Record<LedgerKind, MonitorItemKind>> = {
  script: 'script',
  terminal: 'terminal',
  turn: 'agent',
  chat: 'agent',
  planner: 'agent',
  summary: 'agent',
  probe: 'process',
};

type Params = {
  readonly ports: ReadonlyArray<PortRow>;
  readonly started: ReadonlyArray<StartedRow>;
  readonly processByPid: ReadonlyMap<number, MonitorProcess>;
  readonly ledgerBySpawn: ReadonlyMap<string, LedgerRow>;
  readonly mounts: ReadonlyArray<OwnedMount>;
};

type Draft = {
  ports: PortRow[];
  started: StartedRow | null;
  mount: OwnedMount | null;
  spawnId: string | null;
  kind: MonitorItemKind | null;
};

const newDraft = (): Draft => ({
  ports: [],
  started: null,
  mount: null,
  spawnId: null,
  kind: null,
});

type RowParams = {
  readonly row: PortRow;
};

const kindOfOwner = ({ row }: RowParams): MonitorItemKind | null => {
  const owner = row.owner;
  if (owner === null) {
    return null;
  }
  if (owner.kind === 'script' || owner.kind === 'terminal' || owner.kind === 'agent') {
    return owner.kind;
  }
  return null;
};

const spawnOfOwner = ({ row }: RowParams): string | null => {
  const owner = row.owner;
  if (owner === null) {
    return null;
  }
  return owner.kind === 'script' || owner.kind === 'terminal' || owner.kind === 'agent'
    ? owner.spawnId
    : null;
};

export const monitorItemsOf = ({
  ports,
  started,
  processByPid,
  ledgerBySpawn,
  mounts,
}: Params): ReadonlyArray<MonitorItem> => {
  const drafts = new Map<number, Draft>();
  for (const row of ports) {
    if (row.pid === null || row.state !== 'listening') {
      continue;
    }
    const draft = drafts.get(row.pid) ?? newDraft();
    draft.ports.push(row);
    draft.mount = draft.mount ?? portMountOf({ row, ledgerBySpawn, mounts });
    draft.kind = draft.kind ?? kindOfOwner({ row });
    draft.spawnId = draft.spawnId ?? spawnOfOwner({ row });
    drafts.set(row.pid, draft);
  }
  for (const row of started) {
    const draft = drafts.get(row.pid) ?? newDraft();
    draft.started = row;
    draft.mount = draft.mount ?? row.mount;
    draft.kind = draft.kind ?? KIND_OF_LEDGER[row.kind];
    draft.spawnId = draft.spawnId ?? row.spawnId;
    drafts.set(row.pid, draft);
  }
  return [...drafts.entries()].map(([pid, draft]) => {
    const process = processByPid.get(pid) ?? null;
    const label = draft.ports.map((row) => portLabel({ row })).find((text) => text !== '');
    const processName =
      process?.name ?? draft.ports[0]?.processName ?? draft.started?.processName ?? 'process';
    return {
      key: `pid:${pid}`,
      pid,
      name: label ?? processName,
      processName,
      kind: draft.kind ?? (draft.ports.length > 0 ? 'server' : 'process'),
      ports: draft.ports,
      started: draft.started,
      process,
      cpuPercent: process === null ? null : cpuNowOf({ process }),
      memoryBytes: process?.rssBytes ?? draft.started?.rssBytes ?? 0,
      startedAt: process?.startedAt ?? draft.started?.startedAt ?? null,
      mount: draft.mount,
      spawnId: draft.spawnId,
    };
  });
};
