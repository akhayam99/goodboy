import { formatClock } from '../../../../shared/utils/time/formatClock';
import type { SpineRun } from '../../timeline/sessionSpineTypes';

type Props = {
  readonly run: SpineRun;
};

export const ActivityRunHead = ({ run }: Props) => {
  const started =
    run.startedAtMs === null ? [] : [`started ${formatClock({ at: run.startedAtMs })}`];
  return <>{[...run.meta, ...started].join(', ')}</>;
};
