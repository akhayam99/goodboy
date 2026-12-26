import { useCallback, useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { heldOrderOf } from '../../model/heldOrderOf';
import type { WaitingItem } from '../../model/waitingOf';

type Params = {
  readonly items: ReadonlyArray<WaitingItem>;
  readonly isLimit: boolean;
};

type PullParams = {
  readonly sessionId: SessionId;
};

type WaitingQueue = Readonly<{
  open: WaitingItem | null;
  rest: ReadonlyArray<WaitingItem>;
  ready: ReadonlyArray<WaitingItem>;
  pull: (params: PullParams) => void;
}>;

const NO_ORDER: ReadonlyArray<string> = [];

export const useWaitingQueue = ({ items, isLimit }: Params): WaitingQueue => {
  const [held, setHeld] = useState(NO_ORDER);
  const [pulledId, setPulledId] = useState<SessionId | null>(null);
  const ids = useMemo(() => items.map((item) => item.sessionId), [items]);
  const order = heldOrderOf({ held, ids });
  if (order.length !== held.length || order.some((id, index) => held[index] !== id)) {
    setHeld(order);
  }
  const pull = useCallback(({ sessionId }: PullParams): void => {
    setHeld((previous) => [sessionId, ...previous.filter((id) => id !== sessionId)]);
    setPulledId(sessionId);
  }, []);
  const byId = new Map(items.map((item): [string, WaitingItem] => [item.sessionId, item]));
  const queue = order.flatMap((id) => byId.get(id) ?? []);
  const isLimitShown = isLimit && (pulledId === null || order[0] !== pulledId);
  const open = isLimitShown ? null : (queue[0] ?? null);
  const behind = queue.filter((item) => item !== open);
  return {
    open,
    rest: behind.filter((item) => item.reason !== 'pr-approved'),
    ready: behind.filter((item) => item.reason === 'pr-approved'),
    pull,
  };
};
