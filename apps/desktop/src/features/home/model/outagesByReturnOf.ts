import type { ProviderOutage } from '../../../store/slices/providerLimits/providerOutageOf';

type Params = {
  readonly outages: ReadonlyArray<ProviderOutage>;
};

type OutageParams = {
  readonly outage: ProviderOutage;
};

const backAtOf = ({ outage: { cause } }: OutageParams): number =>
  cause.kind === 'usage_limit' && cause.resetAtMs !== undefined
    ? cause.resetAtMs
    : Number.MAX_SAFE_INTEGER;

export const outagesByReturnOf = ({ outages }: Params): ReadonlyArray<ProviderOutage> =>
  [...outages].sort((left, right) => backAtOf({ outage: left }) - backAtOf({ outage: right }));
