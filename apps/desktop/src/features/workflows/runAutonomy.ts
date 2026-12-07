import type { AutoLevel } from '@goodboy/core/auto';
import type { WorkflowAutonomy } from '@goodboy/types';

type Params = {
  readonly autoRun: boolean;
  readonly autonomy?: WorkflowAutonomy;
};

export const runLevelOf = ({ autoRun, autonomy }: Params): AutoLevel =>
  autonomy ?? (autoRun ? 4 : 1);
