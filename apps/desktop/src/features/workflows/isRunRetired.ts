import type { WorkflowRun } from '@goodboy/types';

type Params = {
  readonly run: Pick<WorkflowRun, 'orchestrationStop'> | null | undefined;
};

export const isRunRetired = ({ run }: Params): boolean =>
  run?.orchestrationStop?.kind === 'retired';
