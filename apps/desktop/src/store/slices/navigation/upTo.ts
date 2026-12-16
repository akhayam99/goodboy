import { currentStack } from './currentStack';
import { goHistory } from './goHistory';
import { leadRowOf } from './leadRowOf';
import { locationKey } from './locationKey';
import { PLACE_ROWS } from './placeRows';
import type { GetFn, Location, Place, SetFn } from './types';

type Params = {
  readonly to: Place;
};

type MoveParams = Params & {
  readonly set: SetFn;
  readonly get: GetFn;
};

type SessionParams = {
  readonly from: Place | null;
  readonly to: Place;
};

type ParentParams = {
  readonly get: GetFn;
  readonly to: Place;
  readonly parent: Location;
};

const isInsideSession = ({ from, to }: SessionParams): boolean =>
  from?.at === 'session' && to.at === 'session' && from.sessionId === to.sessionId;

const pushParentAsLeft = ({ get, to, parent }: ParentParams): void => {
  get().navigate({ to, drawer: parent.focus.drawer });
  const { scroll, returnRows, runGroup, runView } = parent.focus;
  get().amendFocus({
    patch: {
      scroll,
      ...(returnRows !== undefined && { returnRows }),
      ...(runGroup !== undefined && { runGroup }),
      ...(runView !== undefined && { runView }),
    },
  });
};

const moveUp = ({ set, get, to }: MoveParams): void => {
  const stack = currentStack(get());
  const previous = stack.entries[stack.index - 1];
  if (previous === undefined || locationKey(previous) !== locationKey({ place: to })) {
    get().navigate({ to });
    return;
  }
  const from = stack.entries[stack.index]?.place ?? null;
  if (isInsideSession({ from, to })) {
    pushParentAsLeft({ get, to, parent: previous });
    return;
  }
  goHistory({ set, get, delta: -1 });
};

export const upTo = (set: SetFn, get: GetFn) => {
  return ({ to }: Params): void => {
    const from = currentStack(get());
    const lead = leadRowOf({ from: from.entries[from.index]?.place ?? null, to });
    moveUp({ set, get, to });
    if (lead === null) {
      return;
    }
    const landed = currentStack(get());
    const rows = landed.entries[landed.index]?.focus.returnRows;
    get().amendFocus({ patch: { returnRows: { ...rows, [PLACE_ROWS.boardLead]: lead } } });
  };
};
