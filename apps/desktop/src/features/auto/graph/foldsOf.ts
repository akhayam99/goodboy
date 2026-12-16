import { countsByStateOf } from './countsByStateOf';
import type { RunGraphFold, RunGraphItem, RunGraphRow } from './runGraphTypes';

type Params = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

type GraphFolds = Readonly<{
  items: ReadonlyArray<RunGraphItem>;
  folds: ReadonlyArray<RunGraphFold>;
}>;

export const foldsOf = ({ rows }: Params): GraphFolds => {
  const byRequest = new Map<number, Array<RunGraphRow>>();
  for (const row of rows) {
    const list = byRequest.get(row.requestIndex) ?? [];
    list.push(row);
    byRequest.set(row.requestIndex, list);
  }
  const folds = new Map<number, RunGraphFold>();
  for (const [requestIndex, group] of byRequest) {
    if (!group.every((row) => row.isSettled)) {
      continue;
    }
    const first = group[0];
    const last = group[group.length - 1];
    if (first === undefined || last === undefined) {
      continue;
    }
    folds.set(requestIndex, {
      key: `fold:${requestIndex}`,
      requestIndex,
      rowKeys: group.map((row) => row.key),
      agentCount: group.filter((row) => row.kind === 'agent').length,
      refusedCount: group.filter((row) => row.kind === 'refusal').length,
      countsByState: countsByStateOf({ rows: group }),
      reportCount: group.reduce((total, row) => total + row.story.made.reportCount, 0),
      startedAtMs: Math.min(...group.map((row) => row.createdAt)),
      endedAtMs: Math.max(...group.map((row) => row.settledAt ?? row.createdAt)),
      firstNumber: first.number,
      lastNumber: last.number,
    });
  }
  const placed = new Set<number>();
  const items: Array<RunGraphItem> = [];
  for (const row of rows) {
    const fold = folds.get(row.requestIndex);
    if (fold === undefined) {
      items.push({ kind: 'row', row });
      continue;
    }
    if (!placed.has(row.requestIndex)) {
      placed.add(row.requestIndex);
      items.push({ kind: 'fold', fold });
    }
  }
  return { items, folds: [...folds.values()] };
};
