import type { SpineState } from '@goodboy/ui/run-spine';
import type { SpineItem } from '../../timeline/sessionSpineTypes';
import type { TimelineTopLevelEntry } from '../../timeline/buildTimelineGroups';

export type RecentRow = Readonly<{
  id: string;
  text: string;
  atMs: number;
  agentId: string | null;
  entry: TimelineTopLevelEntry | null;
}>;

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly limit: number;
};

const TOLD_ABOVE: ReadonlySet<SpineState> = new Set<SpineState>([
  'running',
  'queued',
  'needsYou',
  'needsApproval',
]);

type RowParams = {
  readonly item: SpineItem;
};

const recentRowOf = ({ item }: RowParams): RecentRow | null => {
  if (item.kind === 'day') {
    return null;
  }
  if (item.kind === 'fact') {
    return { id: item.id, text: item.text, atMs: item.atMs, agentId: null, entry: item.entry };
  }
  if (TOLD_ABOVE.has(item.state)) {
    return null;
  }
  return {
    id: item.id,
    text: `${item.title}, ${item.stateWord.toLowerCase()}`,
    atMs: item.atMs,
    agentId: item.agentId,
    entry: item.entry,
  };
};

export const recentRowsOf = ({ items, limit }: Params): ReadonlyArray<RecentRow> =>
  items
    .flatMap((item) => {
      const row = recentRowOf({ item });
      return row === null ? [] : [row];
    })
    .slice(0, limit);
