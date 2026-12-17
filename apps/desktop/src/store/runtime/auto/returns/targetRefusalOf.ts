import type { AutoDelegation } from '@goodboy/db';
import { isAutoReturnDecided } from '../../../../features/auto/isAutoReturnDecided';
import type { ChildRefusal } from '../resolveChild/resolvedDelegateChild';

export type TargetRefusalParams = Readonly<{
  target: AutoDelegation;
  delegations: ReadonlyArray<AutoDelegation>;
  slot: number;
}>;

export const targetRefusalOf = ({
  target,
  delegations,
  slot,
}: TargetRefusalParams): ChildRefusal | null => {
  if (target.outcome === 'blocked' && isAutoReturnDecided({ delegation: target, delegations })) {
    return {
      slot,
      code: 'retry_unavailable',
      message:
        'that task was released or closed, so it cannot be continued: start a new agent for the work, or ask the user',
    };
  }
  return null;
};
