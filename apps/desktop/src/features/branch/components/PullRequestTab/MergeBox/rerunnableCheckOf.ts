import type { PrCheckRun } from '@goodboy/types';
import { actionsJobOf } from '../../../../suggestions/signals/actionsJobOf';

type Params = {
  readonly runs: ReadonlyArray<PrCheckRun>;
};

export const rerunnableCheckOf = ({ runs }: Params): PrCheckRun | null => {
  const [first] = runs;
  const workflows = new Set(runs.map((run) => actionsJobOf({ detailsUrl: run.detailsUrl })?.runId));
  return first === undefined || workflows.size !== 1 || workflows.has(undefined) ? null : first;
};
