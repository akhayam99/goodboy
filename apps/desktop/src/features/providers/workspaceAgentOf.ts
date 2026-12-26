import type { ProviderId, ProviderPolicy } from '@goodboy/types';

type Params = {
  readonly policy: ProviderPolicy | null;
  readonly defaultProviderId: ProviderId | null;
  readonly ready: ReadonlyArray<ProviderId>;
};

export const workspaceAgentOf = ({
  policy,
  defaultProviderId,
  ready,
}: Params): ProviderId | null => {
  if (policy !== null) {
    const usable = policy.filter((entry) => ready.includes(entry.id));
    const next =
      usable.find((entry) => entry.state === 'on') ??
      usable.find((entry) => entry.state === 'backup');
    return next?.id ?? null;
  }
  if (defaultProviderId !== null && ready.includes(defaultProviderId)) {
    return defaultProviderId;
  }
  return ready.length === 1 ? (ready[0] ?? null) : null;
};
