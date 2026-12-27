import type { ProviderId } from '@goodboy/types';
import type { ProviderOutage } from '../../../store/slices/providerLimits/providerOutageOf';

type Params = {
  readonly outages: ReadonlyArray<ProviderOutage>;
};

export type ProviderReturn = Readonly<{
  providerId: ProviderId;
  atMs: number;
}>;

export const providerReturnsOf = ({ outages }: Params): ReadonlyArray<ProviderReturn> =>
  outages
    .flatMap(({ providerId, cause }): ReadonlyArray<ProviderReturn> =>
      cause.kind === 'usage_limit' && cause.resetAtMs !== undefined
        ? [{ providerId, atMs: cause.resetAtMs }]
        : [],
    )
    .sort((left, right) => left.atMs - right.atMs);
