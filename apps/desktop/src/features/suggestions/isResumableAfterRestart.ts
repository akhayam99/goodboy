import type { Agent, WorkflowRun } from '@goodboy/types';
import { isStoppedByRestart } from '../../store/slices/turn/isStoppedByRestart';
import { isRunReadOnly } from '../workflows/isRunReadOnly';

type StoppedParams = Parameters<typeof isStoppedByRestart>[0];

type Params = StoppedParams & {
  readonly agent: StoppedParams['agent'] & Pick<Agent, 'workflowRunId'>;
  readonly workflowRuns: ReadonlyArray<Pick<WorkflowRun, 'id' | 'orchestrationStop'>>;
};

export const isResumableAfterRestart = ({ workflowRuns, ...stopped }: Params): boolean =>
  isStoppedByRestart(stopped) &&
  !isRunReadOnly({ run: workflowRuns.find((run) => run.id === stopped.agent.workflowRunId) });
