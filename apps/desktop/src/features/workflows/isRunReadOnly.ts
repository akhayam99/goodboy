import type { WorkflowRun } from '@goodboy/types';

type Params = {
  readonly run: Pick<WorkflowRun, 'orchestrationStop'> | null | undefined;
};

export const isRunReadOnly = ({ run }: Params): boolean => {
  const kind = run?.orchestrationStop?.kind;
  return kind === 'closed' || kind === 'retired';
};
