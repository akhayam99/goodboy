import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { userMessageTimesOf } from './userMessageTimesOf';

export type TurnAgents = Readonly<{
  key: string;
  delegations: ReadonlyArray<AutoDelegation>;
  spawnedIds: ReadonlySet<string>;
  beforeMs: number;
}>;

type Params = {
  readonly view: AutoTreeView;
};

type AgentRow = {
  readonly first: AutoDelegation;
  readonly latest: AutoDelegation;
  readonly spawnedIds: ReadonlyArray<string>;
};

type TurnParams = {
  readonly cuts: ReadonlyArray<number>;
  readonly createdAt: number;
};

const turnIndexOf = ({ cuts, createdAt }: TurnParams): number =>
  cuts.filter((cut) => cut <= createdAt).length;

type OrderParams = {
  readonly first: AutoDelegation;
  readonly second: AutoDelegation;
};

const spawnOrderOf = ({ first, second }: OrderParams): number => {
  if (first.createdAt !== second.createdAt) {
    return first.createdAt - second.createdAt;
  }
  return first.slot - second.slot;
};

const agentRowsOf = ({ view }: Params): ReadonlyArray<AgentRow> => {
  const byAgent = new Map<string, AgentRow>();
  const ordered = view.delegations
    .filter((delegation) => !delegation.isAdopted)
    .sort((first, second) => spawnOrderOf({ first, second }));
  for (const delegation of ordered) {
    const earlier = byAgent.get(delegation.childAgentId);
    byAgent.set(delegation.childAgentId, {
      first: earlier?.first ?? delegation,
      latest: delegation,
      spawnedIds: [...(earlier?.spawnedIds ?? []), delegation.id],
    });
  }
  return [...byAgent.values()];
};

export const turnAgentsOf = ({ view }: Params): ReadonlyArray<TurnAgents> => {
  const cuts = userMessageTimesOf({ view });
  const byTurn = new Map<number, AgentRow[]>();
  for (const row of agentRowsOf({ view })) {
    const turn = turnIndexOf({ cuts, createdAt: row.first.createdAt });
    byTurn.set(turn, [...(byTurn.get(turn) ?? []), row]);
  }
  return [...byTurn.entries()]
    .sort(([first], [second]) => first - second)
    .map(([turn, rows]) => ({
      key: `turn-${view.tree.id}-${turn}`,
      delegations: rows.map((row) => row.latest),
      spawnedIds: new Set(rows.flatMap((row) => row.spawnedIds)),
      beforeMs: Math.min(...rows.map((row) => row.first.createdAt)),
    }));
};
