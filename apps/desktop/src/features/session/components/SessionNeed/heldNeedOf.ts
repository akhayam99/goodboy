import type { NeedsYouItem } from '../SessionOverviewPane/needsYouItemsOf';

type Params = {
  readonly held: NeedsYouItem | null;
  readonly first: NeedsYouItem | null;
  readonly items: ReadonlyArray<NeedsYouItem>;
  readonly stagedIds: ReadonlyArray<string>;
  readonly actedId: string | null;
  readonly isAway: boolean;
};

type HeldNeed = Readonly<{
  state: 'open' | 'gone' | 'sent' | 'none';
  item: NeedsYouItem | null;
  held: NeedsYouItem | null;
  next: NeedsYouItem | null;
}>;

export const heldNeedOf = ({
  held,
  first,
  items,
  stagedIds,
  actedId,
  isAway,
}: Params): HeldNeed => {
  if (held === null) {
    const state = first !== null ? 'open' : isAway ? 'gone' : 'none';
    return { state, item: first, held: first, next: null };
  }
  const isStaged = held.kind === 'question' && stagedIds.includes(held.question.id);
  const live = items.find((item) => item.id === held.id);
  if (live !== undefined && !isStaged) {
    return { state: 'open', item: live, held, next: null };
  }
  const unsent = items.find(
    (item) =>
      item.kind === 'unsent' &&
      held.kind === 'question' &&
      item.delivery.pairs.some((pair) => pair.id === held.question.id),
  );
  if (unsent !== undefined) {
    return { state: 'open', item: unsent, held: unsent, next: null };
  }
  if (isStaged || actedId === held.id) {
    return first === null
      ? { state: 'sent', item: null, held, next: null }
      : { state: 'open', item: first, held: first, next: null };
  }
  return { state: 'gone', item: held, held, next: first };
};
