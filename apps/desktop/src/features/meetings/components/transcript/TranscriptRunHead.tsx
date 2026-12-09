import { formatClock } from '../../../../shared/utils/time/formatClock';
import { formatDuration } from '../../../../shared/utils/time/formatDuration';
import type { TranscriptRun } from '../../transcriptRunsOf';

type Props = {
  readonly run: TranscriptRun;
};

export const TranscriptRunHead = ({ run }: Props) => {
  const gap = run.gapBeforeMs === null ? null : formatDuration({ durationMs: run.gapBeforeMs });
  const range =
    run.endedAt === null
      ? formatClock({ at: run.startedAt })
      : `${formatClock({ at: run.startedAt })} to ${formatClock({ at: run.endedAt })}`;
  return (
    <div data-transcript-run="" className="flex min-w-0 flex-col gap-tight">
      {gap === null ? null : (
        <p data-transcript-gap="" className="text-meta text-faint-foreground">
          {`${gap} with no recording`}
        </p>
      )}
      <p className="text-meta tabular-nums text-muted-foreground">{range}</p>
    </div>
  );
};
