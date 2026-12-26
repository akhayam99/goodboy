import { useCallback, useState } from 'react';
import type { HeldMode } from '../../../../../shared/hooks/useHeldSlots/heldMode';
import type { HeldSlot } from '../../../../../shared/hooks/useHeldSlots';

type ItemParams = {
  readonly id: string;
};

type Params<Item> = {
  readonly slots: ReadonlyArray<HeldSlot<Item>>;
  readonly mode: HeldMode;
};

type Acted<Item> = {
  readonly slots: ReadonlyArray<HeldSlot<Item>>;
  readonly actedIds: ReadonlySet<string>;
  readonly markActed: (params: ItemParams) => void;
};

const NO_IDS: ReadonlySet<string> = new Set();

export const useActedSlots = <Item extends ItemParams>({
  slots,
  mode,
}: Params<Item>): Acted<Item> => {
  const [actedIds, setActedIds] = useState<ReadonlySet<string>>(NO_IDS);
  const markActed = useCallback(
    ({ id }: ItemParams) =>
      setActedIds((current) => (current.has(id) ? current : new Set([...current, id]))),
    [],
  );
  return {
    slots:
      mode === 'frozen'
        ? slots
        : slots.filter(({ item, isGone }) => !isGone || !actedIds.has(item.id)),
    actedIds,
    markActed,
  };
};
