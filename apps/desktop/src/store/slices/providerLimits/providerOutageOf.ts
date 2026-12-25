import { limitsChipOf } from '@goodboy/core/providers';
import type { ProviderId, ProviderPolicy } from '@goodboy/types';
import type { ProviderOut } from '../../../features/providers/failure/providerFailureTypes';
import type { AppStore } from '../../store';

type Params = {
  readonly state: Partial<
    Pick<AppStore, 'providerLimits' | 'providerCooldowns' | 'providerAvailability'>
  >;
  readonly providerId: ProviderId;
  readonly policy: ProviderPolicy | null;
  readonly nowMs: number;
};

export type ProviderOutage = ProviderOut &
  Readonly<{
    isRefused: boolean;
  }>;

type ResetParams = {
  readonly resetsAt: string | null;
};

const resetMsOf = ({ resetsAt }: ResetParams): number | undefined => {
  const at = resetsAt === null ? Number.NaN : Date.parse(resetsAt);
  return Number.isNaN(at) ? undefined : at;
};

export const providerOutageOf = ({
  state,
  providerId,
  policy,
  nowMs,
}: Params): ProviderOutage | null => {
  const base = { providerId, reason: null };
  const mark = state.providerAvailability?.[providerId]?.failure ?? null;
  if (mark?.failure === 'authentication') {
    return { ...base, cause: { kind: 'authentication' }, isRefused: false };
  }
  const chip = limitsChipOf({ providerId, limits: state.providerLimits?.[providerId], nowMs });
  const isReadOut =
    chip.state === 'out' &&
    policy?.find((entry) => entry.id === providerId)?.keepAfterLimit !== true;
  const isOpenAgain =
    mark !== null &&
    chip.observedAt !== null &&
    Date.parse(chip.observedAt) > mark.at &&
    (chip.state === 'normal' || chip.state === 'warning');
  const isCooling = (state.providerCooldowns?.[providerId] ?? 0) > nowMs && !isOpenAgain;
  if (isCooling && mark?.failure === 'rate_limit' && !isReadOut) {
    return { ...base, cause: { kind: 'rate_limit' }, isRefused: false };
  }
  if (!isCooling && !isReadOut) {
    return null;
  }
  const refusedUntil = mark?.failure === 'usage_limit' ? mark.resetAtMs : undefined;
  const readUntil = isReadOut ? resetMsOf({ resetsAt: chip.resetsAt }) : undefined;
  const resetAtMs = refusedUntil ?? readUntil;
  return {
    ...base,
    cause: { kind: 'usage_limit', ...(resetAtMs !== undefined && { resetAtMs }) },
    isRefused: isCooling && mark?.failure === 'usage_limit' && resetAtMs !== undefined,
  };
};
