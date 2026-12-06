import type {
  EffortLevel,
  ModelPrice,
  ProviderId,
  WorkflowTaskDifficulty,
  WorkflowTaskType,
} from '@goodboy/types';

export type OrchestratorModelOption = {
  readonly provider: ProviderId;
  readonly model: string;
  readonly label: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly taskTypes: ReadonlyArray<WorkflowTaskType>;
  readonly preferredDifficulty: ReadonlyArray<WorkflowTaskDifficulty>;
  readonly contextWindow: number;
  readonly price: ModelPrice | null;
};
