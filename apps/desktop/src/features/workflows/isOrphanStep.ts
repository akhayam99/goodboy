import type { Agent } from '@goodboy/types';

type Params = {
  readonly agent: Pick<Agent, 'workflowRunId' | 'stepId'>;
};

export const isOrphanStep = ({ agent }: Params): boolean =>
  agent.stepId != null && agent.workflowRunId == null;
