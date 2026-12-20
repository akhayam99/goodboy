import type { AutoLevel } from '@goodboy/core/auto';
import type { WorkflowRules } from '@goodboy/types';

type Params = {
  readonly autoRun: boolean;
  readonly snapshot?: WorkflowRules;
};

const SNAPSHOT_WITHOUT_LEVEL = 1;

export const runLevelOf = ({ autoRun, snapshot }: Params): AutoLevel => {
  if (snapshot === undefined) {
    return autoRun ? 4 : 1;
  }
  return snapshot.autonomy ?? SNAPSHOT_WITHOUT_LEVEL;
};
