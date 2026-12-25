export type ProviderAvailabilityState =
  'available' | 'signed-out' | 'quota' | 'rate-limited' | 'down' | 'unknown';

export type ProviderFailureClass = 'authentication' | 'usage_limit' | 'rate_limit' | 'unreachable';

export type ProviderFailureMark = Readonly<{
  failure: ProviderFailureClass;
  at: number;
  resetAtMs?: number;
}>;

export type ProviderAvailability = Readonly<{
  state: ProviderAvailabilityState;
  checkedAt: number | null;
  nextCheckAt: number | null;
  failure: ProviderFailureMark | null;
}>;
