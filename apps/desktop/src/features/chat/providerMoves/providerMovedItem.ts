import type { FailoverCause } from '@goodboy/core/auto';
import type { ProviderId, ProviderRunId, StoppedProcess } from '@goodboy/types';

export type ProviderMovedItem = {
  kind: 'provider_moved';
  key: string;
  runId: ProviderRunId;
  from: ProviderId;
  cause: FailoverCause;
  to: ProviderId | null;
  model: string | null;
  detail: string | null;
  stopped: ReadonlyArray<StoppedProcess>;
};
