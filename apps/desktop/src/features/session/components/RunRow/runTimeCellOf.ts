import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { SessionRun } from '../../sessionRunsOf';

type Params = {
  readonly run: SessionRun;
  readonly now: number;
};

export const runTimeCellOf = ({ run, now }: Params): string =>
  run.startedAt === 0 ? '' : formatAge({ from: new Date(run.startedAt).toISOString(), now });
