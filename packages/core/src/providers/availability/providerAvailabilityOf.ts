import type { ProviderHealthStanding } from '@goodboy/types';
import type { ProviderAvailabilityState, ProviderFailureClass, ProviderFailureMark } from './types';

export const FAILURE_HOLD_MS = 120_000;

export const RATE_LIMITED_HOLD_MS = 60_000;

type Params = Readonly<{
  standing: ProviderHealthStanding;
  isBreakerOpen: boolean;
  isAtLimit: boolean;
  lastRateLimitAtMs: number | null;
  failure: ProviderFailureMark | null;
  nowMs: number;
}>;

const STATE_OF_FAILURE: Readonly<Record<ProviderFailureClass, ProviderAvailabilityState>> = {
  authentication: 'signed-out',
  usage_limit: 'quota',
  rate_limit: 'rate-limited',
  unreachable: 'down',
};

export const providerAvailabilityOf = ({
  standing,
  isBreakerOpen,
  isAtLimit,
  lastRateLimitAtMs,
  failure,
  nowMs,
}: Params): ProviderAvailabilityState => {
  if (standing === 'signed_out' || isBreakerOpen) {
    return 'signed-out';
  }
  if (isAtLimit) {
    return 'quota';
  }
  if (
    failure !== null &&
    (failure.failure === 'authentication' || nowMs - failure.at < FAILURE_HOLD_MS)
  ) {
    return STATE_OF_FAILURE[failure.failure];
  }
  if (lastRateLimitAtMs !== null && nowMs - lastRateLimitAtMs < RATE_LIMITED_HOLD_MS) {
    return 'rate-limited';
  }
  if (standing === 'cannot_check') {
    return 'down';
  }
  if (standing === 'connected') {
    return 'available';
  }
  return 'unknown';
};
