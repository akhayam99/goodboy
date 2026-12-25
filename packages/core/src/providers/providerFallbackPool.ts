import type { ProviderId } from '@goodboy/types';

type PoolParams = {
  readonly provider: ProviderId;
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly enabledProviders: ReadonlyArray<ProviderId> | null;
  readonly coolingDownProviders: ReadonlyArray<ProviderId>;
};

export const taskModelProviderPool = ({
  provider,
  connectedProviders,
  enabledProviders,
  coolingDownProviders,
}: PoolParams): ReadonlyArray<ProviderId> => {
  const hasOrder = enabledProviders != null && enabledProviders.length > 0;
  const ordered = hasOrder
    ? enabledProviders.filter((candidate) => connectedProviders.includes(candidate))
    : connectedProviders;
  return ordered.filter(
    (candidate) => candidate !== provider && !coolingDownProviders.includes(candidate),
  );
};
