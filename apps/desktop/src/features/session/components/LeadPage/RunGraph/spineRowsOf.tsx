import type { SessionId } from '@goodboy/types';
import type { SpineRowData } from '@goodboy/ui/run-spine';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import type { AgentEvent } from '../../../../auto/graph/agentEventTypes';
import type { RunGraph, RunGraphItem, RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { agentRowOf } from './agentRowOf';
import { foldRowOf } from './foldRowOf';
import { laneTonesOf } from './laneTonesOf';
import { runRequestCountOf } from './runRequestCountOf';
import { youMarkerOf } from './youMarkerOf';

type ShowParams = {
  readonly rowKey: string;
};

type Params = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly graph: RunGraph;
  readonly events: ReadonlyArray<AgentEvent>;
  readonly openFolds: ReadonlySet<number>;
  readonly onShowRow: (params: ShowParams) => void;
};

type RowParams = {
  readonly row: RunGraphRow;
};

type ItemParams = {
  readonly item: RunGraphItem;
};

const itemRequestIndexOf = ({ item }: ItemParams): number =>
  item.kind === 'fold' ? item.fold.requestIndex : item.row.requestIndex;

const NOW_MARKER: SpineRowData = {
  id: 'now',
  lane: 0,
  parentId: null,
  state: 'queued',
  isSettled: true,
  isMarker: true,
  number: '',
  stateWord: '',
  title: 'NOW',
  model: null,
  time: null,
  glyph: null,
  provider: null,
  action: null,
  story: null,
};

export const spineRowsOf = ({
  sessionId,
  view,
  graph,
  events,
  openFolds,
  onShowRow,
}: Params): ReadonlyArray<SpineRowData> => {
  const tones = laneTonesOf({ rows: graph.rows });
  const requests = runRequestCountOf({ view });
  const rowOf = ({ row }: RowParams): SpineRowData =>
    agentRowOf({
      sessionId,
      row,
      graph,
      events,
      artifacts: view.artifacts,
      laneTone: row.parentKey === null ? undefined : tones.get(row.parentKey),
      onShowRow,
    });
  const oldestFirst: Array<SpineRowData> = [];
  for (let requestIndex = 0; requestIndex < requests; requestIndex += 1) {
    oldestFirst.push(youMarkerOf({ view, requestIndex }));
    for (const item of graph.items) {
      if (itemRequestIndexOf({ item }) !== requestIndex) {
        continue;
      }
      if (item.kind === 'row') {
        oldestFirst.push(rowOf({ row: item.row }));
        continue;
      }
      if (!openFolds.has(requestIndex)) {
        oldestFirst.push(foldRowOf({ fold: item.fold, graph }));
        continue;
      }
      for (const key of item.fold.rowKeys) {
        const row = graph.rowByKey.get(key);
        if (row !== undefined) {
          oldestFirst.push(rowOf({ row }));
        }
      }
    }
  }
  return [NOW_MARKER, ...oldestFirst.reverse()];
};
