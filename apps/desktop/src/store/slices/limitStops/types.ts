import type { AgentId, ProviderRunId, WorkspaceId } from '@goodboy/types';
import type { LimitStop, LimitStopsState } from './state';

export type { SliceDeps as LimitStopsDeps } from '../../slice-types';

export type RecordLimitStopParams = {
  readonly stop: LimitStop;
};

export type LimitStopOutcome = 'offered' | 'scheduled' | 'failed';

export type LimitStopRunParams = {
  readonly runId: ProviderRunId;
};

export type ClearAgentLimitStopsParams = {
  readonly agentId: AgentId;
};

export type LoadLimitStopsParams = {
  readonly workspaceId: WorkspaceId;
};

export type LimitStopsSlice = LimitStopsState & {
  recordLimitStop(params: RecordLimitStopParams): Promise<LimitStopOutcome>;
  continueAfterLimit(params: LimitStopRunParams): Promise<void>;
  cancelLimitContinue(params: LimitStopRunParams): Promise<void>;
  clearAgentLimitStops(params: ClearAgentLimitStopsParams): Promise<void>;
  loadLimitStops(params: LoadLimitStopsParams): Promise<void>;
  startDueLimitStops(): Promise<void>;
};
