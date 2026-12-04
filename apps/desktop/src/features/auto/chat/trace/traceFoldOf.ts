import { fixerOf, traceFoldLabelOf } from './traceFoldLabelOf';
import type { TraceFoldKind, TraceFoldRow, TraceRow } from './traceFoldTypes';
import type { TraceItem, TraceNode } from './traceTypes';

export const TRACE_OPEN_LIMIT = 5;

type Params = {
  readonly items: ReadonlyArray<TraceItem>;
  readonly openFolds: ReadonlySet<string>;
};

type NodeParams = {
  readonly node: TraceNode;
  readonly all: ReadonlyArray<TraceNode>;
};

type ItemParams = {
  readonly item: TraceItem;
  readonly all: ReadonlyArray<TraceNode>;
  readonly lastHandoff: TraceItem | null;
  readonly firstWaiting: number;
};

const isSettledOk = ({ node, all }: NodeParams): boolean =>
  node.state === 'done' || (node.state === 'notOk' && fixerOf({ node, all }) !== null);

const foldKindOf = ({ item, all, lastHandoff, firstWaiting }: ItemParams): TraceFoldKind | null => {
  if (item.kind === 'lead') {
    return null;
  }
  if (item.kind === 'handoff') {
    return item === lastHandoff ? null : 'done';
  }
  if (isSettledOk({ node: item.node, all })) {
    return 'done';
  }
  const isLaterWaiting = item.node.state === 'waiting' && item.node.step.number !== firstWaiting;
  return isLaterWaiting ? 'waiting' : null;
};

const plain = ({ items }: Pick<Params, 'items'>): ReadonlyArray<TraceRow> =>
  items.map((item): TraceRow => ({ kind: 'item', item }));

export const traceFoldOf = ({ items, openFolds }: Params): ReadonlyArray<TraceRow> => {
  const all = items.flatMap((item) => (item.kind === 'node' ? [item.node] : []));
  if (all.length <= TRACE_OPEN_LIMIT) {
    return plain({ items });
  }
  const leadCount = items.filter((item) => item.kind === 'lead').length;
  if (all.every((node) => isSettledOk({ node, all }))) {
    const isOpen = openFolds.has('all');
    const fold: TraceFoldRow = {
      kind: 'fold',
      key: 'all',
      foldKind: 'all',
      label: traceFoldLabelOf({ foldKind: 'all', nodes: all, all, leadCount }),
      bar: all.map((node) => node.state),
      isOpen,
    };
    return isOpen ? [...plain({ items }), fold] : [fold];
  }
  const firstWaiting = Math.min(
    ...all.filter((node) => node.state === 'waiting').map((node) => node.step.number),
  );
  const lastHandoff = [...items].reverse().find((item) => item.kind === 'handoff') ?? null;
  const rows: TraceRow[] = [];
  let run: TraceItem[] = [];
  let runKind: TraceFoldKind | null = null;
  let deferred: TraceItem[] = [];
  const flush = () => {
    if (runKind === null) {
      return;
    }
    const nodes = run.flatMap((item) => (item.kind === 'node' ? [item.node] : []));
    const key = `${runKind}-${run[0]?.key ?? rows.length}`;
    const isOpen = openFolds.has(key);
    const fold: TraceFoldRow = {
      kind: 'fold',
      key,
      foldKind: runKind,
      label: traceFoldLabelOf({ foldKind: runKind, nodes, all, leadCount: 0 }),
      bar: nodes.map((node) => node.state),
      isOpen,
    };
    rows.push(
      ...(isOpen ? [...plain({ items: run }), fold] : [fold]),
      ...plain({ items: deferred }),
    );
    run = [];
    runKind = null;
    deferred = [];
  };
  for (const item of items) {
    const kind = foldKindOf({ item, all, lastHandoff, firstWaiting });
    if (kind === null && item.kind === 'lead' && runKind !== null) {
      deferred.push(item);
      continue;
    }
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
