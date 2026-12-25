import type { AgentId, ProviderId, ProviderRunId } from '@goodboy/types';
import { providerIdOf } from '../../../../shared/utils/providerIdOf';
import { useAppStore } from '../../../../store';

type Params = {
  readonly agentId: AgentId | null;
  readonly runId: ProviderRunId | null;
};

export const useRunProvider = ({ agentId, runId }: Params): ProviderId | null =>
  useAppStore((state) =>
    agentId === null || runId === null
      ? null
      : providerIdOf({ value: state.runRouting?.[agentId]?.[runId]?.provider ?? null }),
  );
