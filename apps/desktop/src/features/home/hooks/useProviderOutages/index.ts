import { useMemo } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import {
  providerOutageOf,
  type ProviderOutage,
} from '../../../../store/slices/providerLimits/providerOutageOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly now: number;
};

export type ProviderOutages = Readonly<{
  outages: ReadonlyArray<ProviderOutage>;
  isOut: boolean;
}>;

export const useProviderOutages = ({ workspaceId, now }: Params): ProviderOutages => {
  const providers = useAppStore((state) => state.providers);
  const policy = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.providerPool ?? null,
  );
  const providerLimits = useAppStore((state) => state.providerLimits);
  const providerCooldowns = useAppStore((state) => state.providerCooldowns);
  const providerAvailability = useAppStore((state) => state.providerAvailability);
  return useMemo(() => {
    const connected = providers.filter((provider) => provider.connection === 'connected');
    const outages = connected.flatMap((provider) => {
      const outage = providerOutageOf({
        state: { providerLimits, providerCooldowns, providerAvailability },
        providerId: provider.id,
        policy,
        nowMs: now,
      });
      return outage === null ? [] : [outage];
    });
    return { outages, isOut: connected.length > 0 && outages.length === connected.length };
  }, [now, policy, providerAvailability, providerCooldowns, providerLimits, providers]);
};
