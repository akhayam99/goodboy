import { providerStanding, type ProviderStanding } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { providerOutageOf } from '../../../../store/slices/providerLimits/providerOutageOf';
import { useNow } from '../../../../shared/hooks/useNow';
import { formatLimitReset } from '../../limits/formatLimitReset';

type Params = {
  readonly provider: ProviderId;
};

export type ProviderStandingNote = Readonly<{
  standing: ProviderStanding;
  text: string;
}>;

const STANDING_TEXT: Readonly<Record<Exclude<ProviderStanding, 'usable' | 'at-limit'>, string>> = {
  'not-connected': 'Not connected',
  off: 'Off in this workspace',
  backup: 'Backup only',
};

export const useProviderStanding = ({ provider }: Params): ProviderStandingNote | null => {
  const policy = useAppStore((state) =>
    state.currentWorkspaceId == null
      ? null
      : (state.workspaceOverrides?.[state.currentWorkspaceId]?.providerPool ?? null),
  );
  const connection = useAppStore(
    (state) => state.providers.find((candidate) => candidate.id === provider)?.connection ?? null,
  );
  const limits = useAppStore((state) => state.providerLimits?.[provider]);
  const nowMs = useNow(60_000);
  const cooldownUntil = useAppStore((state) => state.providerCooldowns?.[provider]);
  const availability = useAppStore((state) => state.providerAvailability?.[provider]);
  const isSignedOut = availability?.failure?.failure === 'authentication';
  const outage = providerOutageOf({
    providerId: provider,
    policy: null,
    nowMs,
    state: {
      ...(limits !== undefined && { providerLimits: { [provider]: limits } }),
      ...(cooldownUntil !== undefined && { providerCooldowns: { [provider]: cooldownUntil } }),
      ...(availability !== undefined &&
        !isSignedOut && { providerAvailability: { [provider]: availability } }),
    },
  });
  const limitCause = outage?.cause.kind === 'usage_limit' ? outage.cause : null;
  const standing = providerStanding({
    provider,
    context: {
      defaultProvider: provider,
      connected: connection === 'connected' ? [provider] : [],
      atLimit: limitCause === null ? [] : [provider],
      policy,
    },
  });
  if (standing === 'usable') {
    return null;
  }
  if (standing !== 'at-limit') {
    return { standing, text: STANDING_TEXT[standing] };
  }
  const resetAtMs = limitCause?.resetAtMs;
  const until =
    resetAtMs === undefined
      ? ''
      : formatLimitReset({ iso: new Date(resetAtMs).toISOString(), nowMs });
  return { standing, text: until === '' ? 'At limit' : `At limit until ${until}` };
};
