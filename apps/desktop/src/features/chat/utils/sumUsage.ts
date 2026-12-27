import type { ProviderUsage } from '@goodboy/types';

type SumUsageParams = {
  readonly first: ProviderUsage;
  readonly second: ProviderUsage;
};

const sessionTotalsOf = ({ first, second }: SumUsageParams): Partial<ProviderUsage> => {
  const premium = second.sessionPremiumRequests ?? first.sessionPremiumRequests;
  const nano = second.sessionNanoAiu ?? first.sessionNanoAiu;
  return {
    ...(premium !== undefined && { sessionPremiumRequests: premium }),
    ...(nano !== undefined && { sessionNanoAiu: nano }),
  };
};

export const sumUsage = ({ first, second }: SumUsageParams): ProviderUsage => ({
  inputTokens: first.inputTokens + second.inputTokens,
  outputTokens: first.outputTokens + second.outputTokens,
  cachedInputTokens: first.cachedInputTokens + second.cachedInputTokens,
  cacheCreationInputTokens:
    (first.cacheCreationInputTokens ?? 0) + (second.cacheCreationInputTokens ?? 0),
  contextTokens: second.contextTokens ?? first.contextTokens,
  ...(first.premiumRequests !== undefined || second.premiumRequests !== undefined
    ? { premiumRequests: (first.premiumRequests ?? 0) + (second.premiumRequests ?? 0) }
    : {}),
  ...(first.nanoAiu !== undefined || second.nanoAiu !== undefined
    ? { nanoAiu: (first.nanoAiu ?? 0) + (second.nanoAiu ?? 0) }
    : {}),
  ...sessionTotalsOf({ first, second }),
  estimatedCostUsd: first.estimatedCostUsd + second.estimatedCostUsd,
});
