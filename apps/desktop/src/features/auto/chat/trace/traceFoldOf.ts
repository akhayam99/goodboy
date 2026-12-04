import { traceFoldLabelOf } from './traceFoldLabelOf';
import { traceIsSettledOkOf } from './traceIsSettledOkOf';
import type { TraceFoldKind, TraceFoldRow, TraceRow } from './traceFoldTypes';
import type { TraceItem, TraceNode } from './traceTypes';

const TRACE_OPEN_LIMIT = 5;

type Params = {
  readonly items: ReadonlyArray<TraceItem>;
  readonly openFolds: ReadonlySet<string>;
  readonly isFinished: boolean;
};

type ItemParams = {
  readonly item: TraceItem;
  readonly all: ReadonlyArray<TraceNode>;
  readonly lastHandoff: TraceItem | null;
  readonly firstWaiting: number;
};

const foldKindOf = ({ item, all, lastHandoff, firstWaiting }: ItemParams): TraceFoldKind | null => {
  if (item.kind === 'lead') {
    return null;
  }
  if (item.kind === 'handoff') {
    return item === lastHandoff ? null : 'done';
  }
  if (traceIsSettledOkOf({ node: item.node, all })) {
    return 'done';
  }
  const isLaterWaiting = item.node.state === 'waiting' && item.node.step.number !== firstWaiting;
  return isLaterWaiting ? 'waiting' : null;
};

const traceRowsOfItems = ({ items }: Pick<Params, 'items'>): ReadonlyArray<TraceRow> =>
  items.map((item): TraceRow => ({ kind: 'item', item }));

export const traceFoldOf = ({ items, openFolds, isFinished }: Params): ReadonlyArray<TraceRow> => {
  const all = items.flatMap((item) => (item.kind === 'node' ? [item.node] : []));
  const isWaitingForApproval = all.every((node) => node.delegation === null);
  if (all.length <= TRACE_OPEN_LIMIT || isWaitingForApproval) {
    return traceRowsOfItems({ items });
  }
  const leadCount = items.filter((item) => item.kind === 'lead').length;
  if (isFinished && all.every((node) => traceIsSettledOkOf({ node, all }))) {
    const isOpen = openFolds.has('all');
    const fold: TraceFoldRow = {
      kind: 'fold',
      key: 'all',
      foldKind: 'all',
      label: traceFoldLabelOf({ foldKind: 'all', nodes: all, all, leadCount }),
      bar: all.map((node) => node.state),
      isOpen,
    };
    return isOpen ? [...traceRowsOfItems({ items }), fold] : [fold];
  }
  const firstWaiting = Math.min(
    ...all.filter((node) => node.state === 'waiting').map((node) => node.step.number),
  );
  const lastHandoff = [...items].reverse().find((item) => item.kind === 'handoff') ?? null;
  const rows: TraceRow[] = [];
  let run: TraceItem[] = [];
  let runKind: TraceFoldKind | null = null;
  let everything: TraceItem[] = [];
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
      ...(isOpen
        ? [...traceRowsOfItems({ items: everything }), fold]
        : [fold, ...traceRowsOfItems({ items: deferred })]),
    );
    run = [];
    everything = [];
    runKind = null;
    deferred = [];
  };
  for (const item of items) {
    const kind = foldKindOf({ item, all, lastHandoff, firstWaiting });
    if (kind === null && item.kind === 'lead' && runKind !== null) {
      deferred.push(item);
      everything.push(item);
      continue;
    }
    if (kind !== null && kind === runKind) {
      run.push(item);
      everything.push(item);
      continue;
    }
    flush();
    if (kind === null) {
      rows.push({ kind: 'item', item });
      continue;
    }
    run = [item];
    everything = [item];
    runKind = kind;
  }
  flush();
  return rows;
};
