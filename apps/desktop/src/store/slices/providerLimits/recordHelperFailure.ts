import type { BackgroundAttempt } from '@goodboy/core/providers';
import { withFailureCooldown } from '../../../features/providers/taskModelRouting';
import type { GetFn, SetFn } from '../../slice-types';
import { attemptFailureOf } from './attemptFailureOf';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly attempt: BackgroundAttempt;
};

export const recordHelperFailure = ({ set, get, attempt }: Params): void => {
  const { cause, providerId } = attemptFailureOf({ attempt });
  if (cause.kind === 'authentication') {
    get().markProviderFailure({ providerId, failure: cause.kind });
    return;
  }
  if (cause.kind !== 'usage_limit' && cause.kind !== 'rate_limit') {
    return;
  }
  set((state) => ({
    providerCooldowns: withFailureCooldown({
      cooldowns: state.providerCooldowns,
      provider: providerId,
      failure: cause,
      nowMs: Date.now(),
    }),
  }));
  get().markProviderFailure({
    providerId,
    failure: cause.kind,
    ...(cause.kind === 'usage_limit' && { resetAtMs: cause.resetAtMs ?? null }),
  });
};
