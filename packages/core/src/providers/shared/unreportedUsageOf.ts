import { LARGE_REQUEST_MIN_PROMPT_TOKENS, requestPromptTokens } from '../priceLevels';
import type { IsoDateTime, ProviderRunId, RequestUsage, TurnEvent } from '@goodboy/types';

type UnreportedUsageHolder = {
  readonly runId: ProviderRunId;
  readonly now: () => IsoDateTime;
  lastAssistantContextTokens?: number;
  openRequests?: Map<string, RequestUsage>;
};

type Params = {
  readonly ctx: UnreportedUsageHolder;
};

type SumParams = {
  readonly requests: ReadonlyArray<RequestUsage>;
  readonly key: keyof RequestUsage;
};

const requestTokensOf = ({ requests, key }: SumParams): number =>
  requests.reduce((total, request) => total + (request[key] ?? 0), 0);

export const unreportedUsageOf = ({ ctx }: Params): TurnEvent | null => {
  const requests = [...(ctx.openRequests?.values() ?? [])];
  delete ctx.openRequests;
  if (requests.length === 0) {
    return null;
  }
  const longCacheWrite = requestTokensOf({ requests, key: 'longCacheWriteInputTokens' });
  const largeRequests = requests.filter(
    (request) =>
      requestPromptTokens({ request, isCacheInInput: false }) > LARGE_REQUEST_MIN_PROMPT_TOKENS,
  );
  return {
    kind: 'usage',
    runId: ctx.runId,
    usage: {
      inputTokens: requestTokensOf({ requests, key: 'inputTokens' }),
      outputTokens: requestTokensOf({ requests, key: 'outputTokens' }),
      cachedInputTokens: requestTokensOf({ requests, key: 'cachedInputTokens' }),
      cacheCreationInputTokens: requestTokensOf({ requests, key: 'cacheCreationInputTokens' }),
      ...(longCacheWrite > 0 && { longCacheWriteInputTokens: longCacheWrite }),
      ...(ctx.lastAssistantContextTokens !== undefined && {
        contextTokens: ctx.lastAssistantContextTokens,
      }),
      ...(largeRequests.length > 0 && { largeRequests }),
      estimatedCostUsd: 0,
    },
    at: ctx.now(),
  };
};
