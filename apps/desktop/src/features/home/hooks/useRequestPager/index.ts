import { useCallback, useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { heldOrderOf } from '../../model/heldOrderOf';
import type { WaitingItem } from '../../model/waitingOf';

type Params = {
  readonly items: ReadonlyArray<WaitingItem>;
  readonly keptIds: ReadonlyArray<SessionId>;
};

type OpenParams = {
  readonly sessionId: SessionId;
};

type StepParams = {
  readonly by: -1 | 1;
};

type State = Readonly<{
  held: ReadonlyArray<string>;
  open: WaitingItem | null;
  settled: ReadonlyArray<string>;
}>;

type RequestPager = Readonly<{
  open: WaitingItem | null;
  items: ReadonlyArray<WaitingItem>;
  index: number;
  isAway: boolean;
  hasOther: boolean;
  go: (params: OpenParams) => void;
  step: (params: StepParams) => boolean;
  leave: () => void;
}>;

const EMPTY: State = { held: [], open: null, settled: [] };

export const useRequestPager = ({ items, keptIds }: Params): RequestPager => {
  const [state, setState] = useState(EMPTY);
  const byId = useMemo(
    () => new Map(items.map((item): [string, WaitingItem] => [item.sessionId, item])),
    [items],
  );
  const ids = items.map((item) => item.sessionId);
  const keptPlaces = keptIds.filter((id) => state.held.includes(id) && !byId.has(id));
  const isStaying = state.open !== null && !state.settled.includes(state.open.sessionId);
  const isHeldAway = state.open !== null && isStaying && !byId.has(state.open.sessionId);
  const held = heldOrderOf({
    held: state.held,
    ids: [
      ...ids,
      ...keptPlaces,
      ...(isHeldAway && state.open !== null ? [state.open.sessionId] : []),
    ],
  });
  const known =
    state.open === null
      ? null
      : (byId.get(state.open.sessionId) ?? (isStaying ? state.open : null));
  const fallbackId =
    held.find((id) => !state.settled.includes(id)) ?? held.find((id) => byId.has(id));
  const open = known ?? (fallbackId === undefined ? null : (byId.get(fallbackId) ?? null));
  const settled = state.settled.filter((id) => byId.has(id));
  const isSame =
    open === state.open &&
    held.length === state.held.length &&
    held.every((id, index) => state.held[index] === id) &&
    settled.length === state.settled.length;
  if (!isSame) {
    setState({ held, open, settled });
  }

  const go = useCallback(
    ({ sessionId }: OpenParams): void => {
      const next = byId.get(sessionId);
      if (next !== undefined) {
        setState((previous) => ({ ...previous, open: next }));
      }
    },
    [byId],
  );
  const shown = held.filter((id) => byId.has(id) || id === open?.sessionId);
  const index = open === null ? -1 : shown.indexOf(open.sessionId);
  const step = ({ by }: StepParams): boolean => {
    const next = byId.get(shown[index + by] ?? '');
    if (next === undefined) {
      return false;
    }
    go({ sessionId: next.sessionId });
    return true;
  };
  const leave = (): void => {
    if (open === null) {
      return;
    }
    const after = [...shown.slice(index + 1), ...shown.slice(0, index)];
    const nextId = after.find((id) => byId.has(id) && !settled.includes(id));
    setState({
      held,
      open: nextId === undefined ? open : (byId.get(nextId) ?? null),
      settled: [...settled.filter((id) => id !== open.sessionId), open.sessionId],
    });
  };
  return {
    open,
    items: held.flatMap((id) => byId.get(id) ?? []),
    index,
    isAway: open !== null && !byId.has(open.sessionId),
    hasOther: items.some((item) => item.sessionId !== open?.sessionId),
    go,
    step,
    leave,
  };
};
