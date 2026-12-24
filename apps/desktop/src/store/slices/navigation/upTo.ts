import { currentStack } from './currentStack';
import { goHistory } from './goHistory';
import { keepLeadRow } from './keepLeadRow';
import { locationKey } from './locationKey';
import type { GetFn, Place, SetFn } from './types';

type Params = {
  readonly to: Place;
};

export const upTo = (set: SetFn, get: GetFn) => {
  return ({ to }: Params): void => {
    const stack = currentStack(get());
    const from = stack.entries[stack.index]?.place ?? null;
    const previous = stack.entries[stack.index - 1];
    if (previous !== undefined && locationKey(previous) === locationKey({ place: to })) {
      goHistory({ set, get, delta: -1 });
      keepLeadRow({ get, from });
      return;
    }
    get().navigate({ to });
    keepLeadRow({ get, from });
  };
};
