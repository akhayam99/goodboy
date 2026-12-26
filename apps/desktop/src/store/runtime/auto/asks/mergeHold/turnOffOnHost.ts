import type { SessionId } from '@goodboy/types';
import type { AgentVerbContext } from '../../verbContext';
import type { MergeHold } from './mergeHoldsOf';
import { isTurnedOnLater } from './isTurnedOnLater';

export type TurnedOff = 'cancelled' | 'was_off' | 'ended';

type Via = Readonly<{ sessionId: SessionId; mountId: string }>;

type Params = {
  readonly ctx: AgentVerbContext;
  readonly hold: Pick<MergeHold, 'sessionId' | 'mountId' | 'number' | 'merge'>;
  readonly via?: Via;
  readonly isAnyones?: boolean;
};

export const turnOffOnHost = async ({
  ctx,
  hold,
  via = hold,
  isAnyones = false,
}: Params): Promise<TurnedOff> => {
  const { number, merge } = hold;
  const target = { sessionId: via.sessionId, mountId: via.mountId, number };
  const now = await ctx.ports.readAutoMerge(target);
  if (!now.isOpen) {
    return 'ended';
  }
  if (!now.isOn || (!isAnyones && isTurnedOnLater({ merge, now }))) {
    return 'was_off';
  }
  await ctx.ports.cancelAutoMerge(target);
  return 'cancelled';
};
