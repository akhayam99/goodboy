import { useFitColumns } from '@goodboy/ui';
import type { MonitorProcess } from '@goodboy/core/monitoring';
import { cpuNowOf } from '@goodboy/core/monitoring';
import { formatCpu } from '../../formatCpu';
import { formatMemory } from '../../formatMemory';
import { formatUptime } from '../../formatUptime';

type Props = {
  readonly process: MonitorProcess | null;
  readonly now: number;
};

const VALUE = 'text-right tabular-nums text-muted-foreground';

export const PinnedMetrics = ({ process, now }: Props) => {
  const fit = useFitColumns({});
  return (
    <>
      {fit.shown.has('up') ? (
        <span className={VALUE}>
          {process === null ? '' : formatUptime({ startedAt: process.startedAt, now })}
        </span>
      ) : null}
      {fit.shown.has('cpu') ? (
        <span className={VALUE}>
          {process === null ? '' : formatCpu({ percent: cpuNowOf({ process }) })}
        </span>
      ) : null}
      {fit.shown.has('memory') ? (
        <span className={VALUE}>
          {process === null ? '' : formatMemory({ bytes: process.rssBytes })}
        </span>
      ) : null}
      {fit.shown.has('command') ? (
        <span className="min-w-0 truncate text-code text-faint-foreground">
          {process?.argsMasked ?? ''}
        </span>
      ) : null}
    </>
  );
};
