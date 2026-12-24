import { currentStack } from './currentStack';
import { leadRowOf } from './leadRowOf';
import { PLACE_ROWS } from './placeRows';
import type { GetFn, Place } from './types';

type Params = {
  readonly get: GetFn;
  readonly from: Place | null;
};

export const keepLeadRow = ({ get, from }: Params): void => {
  const stack = currentStack(get());
  const landed = stack.entries[stack.index];
  if (landed === undefined) {
    return;
  }
  const lead = leadRowOf({ from, to: landed.place });
  if (lead === null) {
    return;
  }
  get().amendFocus({
    patch: { returnRows: { ...landed.focus.returnRows, [PLACE_ROWS.boardLead]: lead } },
  });
};
