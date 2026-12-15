import { useCallback, useMemo, useState } from 'react';
import type { SpineItem } from '../../../../timeline/sessionSpineTypes';

type IdParams = {
  readonly id: string;
};

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly forcedOpenIds: ReadonlyArray<string>;
};

export type ActivityOpenIds = {
  readonly openIds: ReadonlyArray<string>;
  readonly toggle: (params: IdParams) => void;
};

export const useActivityOpenIds = ({ items, forcedOpenIds }: Params): ActivityOpenIds => {
  const [choices, setChoices] = useState<ReadonlyMap<string, boolean>>(new Map());
  const openIds = useMemo(
    () =>
      items.flatMap((item) => {
        if (item.kind !== 'run') {
          return [];
        }
        const wasChosenOpen = choices.get(item.id);
        const isOpen = forcedOpenIds.includes(item.id) || (wasChosenOpen ?? item.isOpenByDefault);
        return isOpen ? [item.id] : [];
      }),
    [choices, forcedOpenIds, items],
  );
  const toggle = useCallback(
    ({ id }: IdParams) =>
      setChoices((current) => {
        const next = new Map(current);
        next.set(id, !openIds.includes(id));
        return next;
      }),
    [openIds],
  );
  return { openIds, toggle };
};
