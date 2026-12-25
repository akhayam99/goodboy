import type { VoiceTurnItem } from '@goodboy/types';

type ReadItem = Extract<VoiceTurnItem, { readonly kind: 'read' }>;

type Params = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

export type TurnItemGroup =
  | { readonly kind: 'reads'; readonly reads: ReadonlyArray<ReadItem> }
  | { readonly kind: 'actions'; readonly stepIndexes: ReadonlyArray<number> }
  | { readonly kind: 'item'; readonly item: VoiceTurnItem };

export const turnItemGroupsOf = ({ items }: Params): ReadonlyArray<TurnItemGroup> =>
  items.reduce<ReadonlyArray<TurnItemGroup>>((groups, item) => {
    const last = groups[groups.length - 1];
    if (item.kind === 'read') {
      return last?.kind === 'reads'
        ? [...groups.slice(0, -1), { kind: 'reads', reads: [...last.reads, item] }]
        : [...groups, { kind: 'reads', reads: [item] }];
    }
    if (item.kind === 'action') {
      return groups.some((group) => group.kind === 'actions')
        ? groups.map((group) =>
            group.kind === 'actions'
              ? { kind: 'actions', stepIndexes: [...group.stepIndexes, item.stepIndex] }
              : group,
          )
        : [...groups, { kind: 'actions', stepIndexes: [item.stepIndex] }];
    }
    return [...groups, { kind: 'item', item }];
  }, []);
