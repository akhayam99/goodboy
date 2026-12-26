import type { ProviderId, ProviderPolicy } from '@goodboy/types';
import { workspaceAgentOf } from '../../providers/workspaceAgentOf';

type Params = {
  readonly held: ProviderId | null;
  readonly saved: ProviderId | null;
  readonly policy: ProviderPolicy | null;
  readonly defaultProviderId: ProviderId | null;
  readonly ready: ReadonlyArray<ProviderId>;
};

export const defaultAgentOf = ({
  held,
  saved,
  policy,
  defaultProviderId,
  ready,
}: Params): ProviderId | null => {
  if (policy !== null || defaultProviderId !== null) {
    return workspaceAgentOf({ policy, defaultProviderId, ready });
  }
  if (held !== null && ready.includes(held)) {
    return held;
  }
  if (saved !== null && ready.includes(saved)) {
    return saved;
  }
  return ready.length === 1 ? (ready[0] ?? null) : null;
};
