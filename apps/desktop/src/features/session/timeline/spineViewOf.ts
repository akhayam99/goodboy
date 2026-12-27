import type { SpineItem, SpineTopItem } from './sessionSpineTypes';
import { spineDayRulesOf } from './spine/spineDayRulesOf';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly query: string;
  readonly mountIds: ReadonlySet<string>;
  readonly focusAgentId: string | null;
  readonly now: number;
};

export type SpineView = Readonly<{
  items: ReadonlyArray<SpineItem>;
  forcedOpenIds: ReadonlyArray<string>;
}>;

type ItemParams = {
  readonly item: SpineTopItem;
};

const searchedTextOf = ({ item }: ItemParams): string => {
  if (item.kind === 'request') {
    return item.text;
  }
  const own =
    item.kind === 'fact'
      ? item.details
      : item.events.flatMap((event) => [event.text, ...event.details]);
  return [item.text, ...own].join('\n');
};

export const spineViewOf = ({ items, query, mountIds, focusAgentId, now }: Params): SpineView => {
  const needle = query.trim().toLowerCase();
  const isKept = ({ item }: ItemParams): boolean =>
    (mountIds.size === 0 || item.mountIds.some((id) => mountIds.has(id))) &&
    (needle === '' || searchedTextOf({ item }).toLowerCase().includes(needle)) &&
    (focusAgentId === null || item.agentIds.includes(focusAgentId));
  const kept = items.flatMap((item): ReadonlyArray<SpineTopItem> =>
    item.kind !== 'day' && isKept({ item }) ? [item] : [],
  );
  const isNarrowed = needle !== '' || focusAgentId !== null;
  return {
    items: spineDayRulesOf({ items: kept, now }),
    forcedOpenIds: isNarrowed
      ? kept.flatMap((item) => (item.kind === 'fact' ? [] : [item.id]))
      : [],
  };
};
