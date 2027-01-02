import { classifyProviderError } from '@goodboy/core/providers';
import type { FailoverCause } from '@goodboy/core/auto';
import type { ProviderId, ProviderRunId } from '@goodboy/types';
import type { ExecutedAgentRouting } from '../../../store/slices/turn/executedAgentRouting';
import { providerIdOf } from '../../../shared/utils/providerIdOf';
import type { TranscriptItem } from '../utils/transcript-items';

type Params = {
  readonly item: TranscriptItem;
  readonly routings: Readonly<Record<ProviderRunId, ExecutedAgentRouting>>;
};

export type ProviderRefusal = Readonly<{
  runId: ProviderRunId;
  from: ProviderId;
  cause: FailoverCause;
  detail: string | null;
}>;

export const providerRefusalOf = ({ item, routings }: Params): ProviderRefusal | null => {
  if (item.kind === 'auth_required') {
    return {
      runId: item.runId,
      from: item.providerId,
      cause: 'authentication',
      detail: item.detail,
    };
  }
  if (item.kind !== 'error' || item.runId === undefined) {
    return null;
  }
  const from = providerIdOf({ value: routings[item.runId]?.provider ?? null });
  const { kind } = classifyProviderError({ message: item.message });
  if (
    from === null ||
    kind === 'other' ||
    kind === 'cli_too_old' ||
    kind === 'timeout' ||
    kind === 'context_full' ||
    kind === 'read_only_unheld'
  ) {
    return null;
  }
  return { runId: item.runId, from, cause: kind, detail: item.message };
};
