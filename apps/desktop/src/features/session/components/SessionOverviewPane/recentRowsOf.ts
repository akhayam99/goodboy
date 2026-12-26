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

type Told = Readonly<{
  isWorkTold: boolean;
  isAskTold: boolean;
}>;

type Params = Told & {
  readonly items: ReadonlyArray<SpineItem>;
  readonly limit: number;
};

type StateParams = Told & {
  readonly state: SpineState;
};

const isToldAbove = ({ state, isWorkTold, isAskTold }: StateParams): boolean => {
  if (state === 'running') {
    return isWorkTold;
  }
  return isAskTold && (state === 'needsYou' || state === 'needsApproval');
};

type RowParams = Told & {
  readonly item: SpineItem;
};

const recentRowOf = ({ item, isWorkTold, isAskTold }: RowParams): RecentRow | null => {
  if (item.kind === 'day') {
    return null;
  }
  if (item.kind === 'fact') {
    return { id: item.id, text: item.text, atMs: item.atMs, agentId: null, entry: item.entry };
  }
  if (isToldAbove({ state: item.state, isWorkTold, isAskTold })) {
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

export const recentRowsOf = ({
  items,
  limit,
  isWorkTold,
  isAskTold,
}: Params): ReadonlyArray<RecentRow> =>
  items
    .flatMap((item) => {
      const row = recentRowOf({ item, isWorkTold, isAskTold });
      return row === null ? [] : [row];
    })
    .slice(0, limit);
