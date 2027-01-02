import type { ResultMergeAsk } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import type { AgentVerbContext } from '../../verbContext';
import { AUTO_MERGE_REFUSED } from '../runMergeOf';
import { hostTargetOf } from './hostTargetOf';
import { mergeChoiceNowOf } from './mergeChoiceNowOf';
import type { MergeHold } from './mergeHoldsOf';
import { mergeMessageOf } from './mergeMessageOf';
import { turnOffOnHost, type TurnedOff } from './turnOffOnHost';
import { writeMerge } from './writeMerge';

type NextParams = {
  readonly hold: MergeHold;
  readonly turned: TurnedOff;
  readonly isNeverNow: boolean;
};

const mergeAfterTakeBack = ({ hold, turned, isNeverNow }: NextParams): ResultMergeAsk => {
  const { merge, isLive } = hold;
  const { method, sha } = merge;
  if (turned === 'ended') {
    return { state: 'ended', method, sha };
  }
  if (merge.state === 'turning_off') {
    return { state: isLive ? 'declined' : 'off', method, sha };
  }
  const isTakenBackByYou = merge.state === 'on' && turned === 'was_off';
  const canAsk = isLive && !isNeverNow && !isTakenBackByYou;
  return canAsk
    ? { state: 'asked', method, sha, ...(merge.rule !== undefined && { rule: merge.rule }) }
    : { state: 'off', method, sha };
};

type Params = {
  readonly ctx: AgentVerbContext;
  readonly hold: MergeHold;
  readonly via?: Readonly<{ sessionId: SessionId; mountId: string }>;
};

export const takeMergeBack = async ({ ctx, hold, via }: Params): Promise<void> => {
  const choice = await mergeChoiceNowOf({ ctx, delegation: hold.delegation });
  const isAnswered = hold.merge.state === 'on' || hold.merge.state === 'turning_on';
  if (isAnswered && choice === 'on') {
    const { method, sha, state } = hold.merge;
    const target = hostTargetOf({ hold, ...(via !== undefined && { via }) });
    const isOn = state === 'on' || (await ctx.ports.readAutoMerge(target)).isOn;
    await writeMerge({ ctx, hold, next: isOn ? null : { state: 'asked', method, sha } });
    return;
  }
  const turned = await turnOffOnHost({ ctx, hold, ...(via !== undefined && { via }) });
  const next = mergeAfterTakeBack({ hold, turned, isNeverNow: choice === 'off' });
  await writeMerge({
    ctx,
    hold,
    next,
    message:
      next.state === 'off' && choice === 'off'
        ? AUTO_MERGE_REFUSED
        : mergeMessageOf({ state: next.state }),
  });
};
