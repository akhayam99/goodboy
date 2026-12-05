import type { WorkspaceId, Workflow, StepDef, SessionId, Agent, AgentId } from '@goodboy/types';

export type WorkflowsState = {
  readonly phaseTemplates: Readonly<Record<WorkspaceId, ReadonlyArray<Workflow>>>;
  readonly stepLibrary: Readonly<Record<WorkspaceId, ReadonlyArray<StepDef>>>;
  readonly sessionWorkflows: Readonly<Record<SessionId, ReadonlyArray<Workflow>>>;
  readonly sessionPhaseRuns: Readonly<Record<SessionId, ReadonlyArray<Agent>>>;
  readonly clusterStartAttempts: Readonly<Record<AgentId, number>>;
  readonly clusterStepStartAttempts: Readonly<Record<AgentId, number>>;
  readonly workflowContinueAttempts: Readonly<Record<AgentId, number>>;
  readonly stepSummaryDegraded: Readonly<Record<AgentId, boolean>>;
  readonly degradedStepOutputs: Readonly<Record<AgentId, string>>;
  readonly scoutSelfExploreTasked: Readonly<Record<AgentId, true>>;
  readonly silentlyEndedSteps: Readonly<Record<AgentId, string>>;
};

export const workflowsInitialState: WorkflowsState = {
  phaseTemplates: {},
  stepLibrary: {},
  sessionWorkflows: {},
  sessionPhaseRuns: {},
  clusterStartAttempts: {},
  clusterStepStartAttempts: {},
  workflowContinueAttempts: {},
  stepSummaryDegraded: {},
  degradedStepOutputs: {},
  scoutSelfExploreTasked: {},
  silentlyEndedSteps: {},
};
