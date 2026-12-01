import { formatAge } from '../../../../../../shared/utils/time/formatAge';
import { formatSpan } from '../../../../../../shared/utils/time/formatSpan';
import type { SessionRun } from '../../../../sessionRunsOf';

type Params = {
  readonly run: SessionRun;
  readonly now: number;
};

export const runTimeCellOf = ({ run, now }: Params): string => {
  if (run.revisingSince !== null) {
    return formatSpan({ from: run.revisingSince, to: now });
  }
  return run.startedAt === 0 ? '' : formatAge({ from: new Date(run.startedAt).toISOString(), now });
};
