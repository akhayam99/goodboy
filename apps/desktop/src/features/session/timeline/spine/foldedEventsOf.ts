import { countNoun } from '../../../../shared/utils/countNoun';
import type { RunGraph, RunGraphFold } from '../../../auto/graph/runGraphTypes';
import { messageAuthorOf } from '../../../../shared/utils/assistantPart/messageAuthorOf';
import type { SpineEvent } from '../sessionSpineTypes';
import { spineEventOf } from './spineEventOf';

type Params = {
  readonly runId: string;
  readonly graph: RunGraph;
  readonly events: ReadonlyArray<SpineEvent>;
  readonly rootAsk: string | null;
  readonly askByRequestIndex: ReadonlyMap<number, string>;
  readonly leadAgentId: string;
};

type FoldParams = {
  readonly runId: string;
  readonly fold: RunGraphFold;
  readonly ordinal: number;
  readonly title: string | null;
  readonly atMs: number;
  readonly hidden: ReadonlyArray<SpineEvent>;
  readonly leadAgentId: string;
};

type TitleParams = {
  readonly askByRequestIndex: ReadonlyMap<number, string>;
  readonly requestIndex: number;
  readonly rootAsk: string | null;
};

const TITLE_LIMIT = 48;

const requestTitleOf = ({
  askByRequestIndex,
  requestIndex,
  rootAsk,
}: TitleParams): string | null => {
  const text = askByRequestIndex.get(requestIndex) ?? (requestIndex === 0 ? rootAsk : null);
  if (text === null) {
    return null;
  }
  const clean = messageAuthorOf({ text }).words.trim().replace(/\s+/g, ' ');
  if (clean === '') {
    return null;
  }
  return clean.length > TITLE_LIMIT ? `${clean.slice(0, TITLE_LIMIT)}...` : clean;
};

type CountsTextOfParams = {
  readonly fold: RunGraphFold;
};

const countsTextOf = ({ fold }: CountsTextOfParams): string => {
  const failed = (fold.countsByState.failed ?? 0) + (fold.countsByState.timed_out ?? 0);
  return [
    countNoun({ count: fold.agentCount, one: 'agent' }),
    ...(failed > 0 ? [`${failed} failed`] : []),
    ...(fold.refusedCount > 0 ? [`${fold.refusedCount} refused`] : []),
    ...(fold.reportCount > 0 ? [countNoun({ count: fold.reportCount, one: 'report' })] : []),
  ].join(', ');
};

const foldEventOf = ({
  runId,
  fold,
  ordinal,
  title,
  atMs,
  hidden,
  leadAgentId,
}: FoldParams): SpineEvent =>
  spineEventOf({
    id: `${runId}:${fold.key}`,
    atMs,
    parts: [
      {
        kind: 'text',
        text: `Request ${ordinal}${title === null ? '' : `, ${title}`}: ${countsTextOf({ fold })}`,
      },
    ],
    requestIndex: fold.requestIndex,
    open: { kind: 'request', agentId: leadAgentId, requestIndex: fold.requestIndex },
    openLabel: 'Open in graph',
    fold: {
      runId,
      requestIndex: fold.requestIndex,
      agentCount: fold.agentCount,
      failedCount: (fold.countsByState.failed ?? 0) + (fold.countsByState.timed_out ?? 0),
      reportCount: fold.reportCount,
      hidden,
    },
  });

export const foldedEventsOf = ({
  runId,
  graph,
  events,
  rootAsk,
  askByRequestIndex,
  leadAgentId,
}: Params): ReadonlyArray<SpineEvent> => {
  const indexes = [
    ...new Set([
      ...graph.rows.map((row) => row.requestIndex),
      ...events.flatMap((event) => (event.requestIndex === null ? [] : [event.requestIndex])),
    ]),
  ].sort((first, second) => first - second);
  const newest = indexes[indexes.length - 1];
  if (newest === undefined || indexes.length < 2) {
    return events;
  }
  const folded = graph.folds.filter((fold) => fold.requestIndex < newest);
  if (folded.length === 0) {
    return events;
  }
  const foldedIndexes = new Set(folded.map((fold) => fold.requestIndex));
  const kept = events.filter(
    (event) => event.requestIndex === null || !foldedIndexes.has(event.requestIndex),
  );
  const folds = folded.map((fold) => {
    const inside = events.filter((event) => event.requestIndex === fold.requestIndex);
    const atMs = inside.reduce((latest, event) => Math.max(latest, event.atMs), fold.endedAtMs);
    return foldEventOf({
      runId,
      fold,
      ordinal: indexes.indexOf(fold.requestIndex) + 1,
      title: requestTitleOf({ askByRequestIndex, requestIndex: fold.requestIndex, rootAsk }),
      atMs,
      hidden: inside,
      leadAgentId,
    });
  });
  return [...kept, ...folds].sort((first, second) =>
    second.atMs === first.atMs ? first.id.localeCompare(second.id) : second.atMs - first.atMs,
  );
};
