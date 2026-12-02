import type { ReactNode } from 'react';
import type { Agent, WorkflowRun } from '@goodboy/types';
import type { RowState } from '../../../workTreeModel/rowState';
import { isRunReadOnly } from '../../isRunReadOnly';
import { RunStepKeepWorking } from './RunStepKeepWorking';
import { RunStepSkipAndGoOn } from './RunStepSkipAndGoOn';

type Params = {
  readonly agent: Agent;
  readonly state: RowState;
  readonly run: Pick<WorkflowRun, 'orchestrationStop'> | null | undefined;
};

export const stuckActionOf = ({ agent, state, run }: Params): ReactNode => {
  if (isRunReadOnly({ run })) {
    return null;
  }
  if (state.reason?.kind === 'notFinished') {
    return <RunStepKeepWorking agent={agent} />;
  }
  if (agent.status === 'blocked' && agent.workflowRunId != null && agent.parentAgentId == null) {
    return <RunStepSkipAndGoOn agent={agent} workflowRunId={agent.workflowRunId} />;
  }
  return null;
};
