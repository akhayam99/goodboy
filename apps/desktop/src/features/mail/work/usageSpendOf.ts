import { computeProviderCostUsd, type AuxUsage } from '@goodboy/core/providers';
import type { ProviderId, ProviderUsage } from '@goodboy/types';

export type UsageSpend = {
  readonly usd: number | null;
  readonly tokens: number | null;
};

type Params = {
  readonly providerId: ProviderId;
  readonly model: string;
  readonly usage: AuxUsage | ProviderUsage;
};

export const usageSpendOf = ({ providerId, model, usage }: Params): UsageSpend => {
  const told = usage.estimatedCostUsd ?? 0;
  const tokens = usage.inputTokens + usage.outputTokens;
  if (told > 0) {
    return { usd: told, tokens: tokens > 0 ? tokens : null };
  }
  if (tokens === 0) {
    return { usd: null, tokens: null };
  }
  const usd = computeProviderCostUsd({
    providerId,
    model,
    usage: { ...usage, estimatedCostUsd: 0 },
  });
  return { usd: usd > 0 ? usd : null, tokens };
};
