import { traceFoldLabelOf } from './traceFoldLabelOf';
import { traceIsSettledOkOf } from './traceIsSettledOkOf';
import type { TraceFoldKind, TraceRow } from './traceFoldTypes';
import type { TraceItem, TraceNode, TraceNodeItem } from './traceTypes';

const TRACE_OPEN_LIMIT = 5;
const WAITING_OPEN_LIMIT = 3;

type Params = {
  readonly items: ReadonlyArray<TraceItem>;
  readonly keptOpenIds?: ReadonlySet<string>;
};

type KindParams = {
  readonly node: TraceNode;
  readonly all: ReadonlyArray<TraceNode>;
  readonly firstWaiting: number;
  readonly keptOpenIds: ReadonlySet<string>;
};

type RunParams = {
  readonly foldKind: TraceFoldKind;
  readonly items: ReadonlyArray<TraceNodeItem>;
  readonly all: ReadonlyArray<TraceNode>;
};

const NO_IDS: ReadonlySet<string> = new Set();

const foldKindOf = ({ node, all, firstWaiting, keptOpenIds }: KindParams): TraceFoldKind | null => {
  if (keptOpenIds.has(node.key)) {
    return null;
  }
  if (all.length > TRACE_OPEN_LIMIT && traceIsSettledOkOf({ node, all })) {
    return 'done';
  }
  return node.state === 'waiting' && node.step.number > firstWaiting ? 'waiting' : null;
};

const rowsOfRun = ({ foldKind, items, all }: RunParams): ReadonlyArray<TraceRow> => {
  const [first] = items;
  if (first === undefined || items.length === 1) {
    return items.map((item): TraceRow => ({ kind: 'item', item }));
  }
  const nodes = items.map((item) => item.node);
  const label = traceFoldLabelOf({ foldKind, nodes, all });
  return [{ kind: 'fold', key: `${foldKind}-${first.key}`, foldKind, label, items }];
};

export const traceFoldOf = ({ items, keptOpenIds = NO_IDS }: Params): ReadonlyArray<TraceRow> => {
  const all = items.flatMap((item) => (item.kind === 'node' ? [item.node] : []));
  if (all.every((node) => node.delegation === null)) {
    return items.map((item): TraceRow => ({ kind: 'item', item }));
  }
  const waiting = all.filter((node) => node.state === 'waiting').map((node) => node.step.number);
  const firstWaiting =
    waiting.length > WAITING_OPEN_LIMIT ? Math.min(...waiting) : Number.POSITIVE_INFINITY;
  const rows: TraceRow[] = [];
  let run: TraceNodeItem[] = [];
  let runKind: TraceFoldKind | null = null;
  let changes: TraceItem[] = [];
  const flush = () => {
    if (runKind !== null) {
      rows.push(...rowsOfRun({ foldKind: runKind, items: run, all }));
    }
    rows.push(...changes.map((item): TraceRow => ({ kind: 'item', item })));
    run = [];
    runKind = null;
    changes = [];
  };
  for (const item of items) {
    if (item.kind === 'lead') {
      changes.push(item);
      continue;
    }
    const kind = foldKindOf({ node: item.node, all, firstWaiting, keptOpenIds });
    if (kind !== null && kind === runKind) {
      run.push(item);
      continue;
    }
    flush();
    if (kind === null) {
      rows.push({ kind: 'item', item });
      continue;
    }
    run = [item];
    runKind = kind;
  }
  flush();
  return rows;
};
