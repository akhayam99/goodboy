import { useNow } from '../../shared/hooks/useNow';
import { formatDuration } from '../../shared/utils/time/formatDuration';

type Props = {
  readonly startedAt: number;
};

const TICK_MS = 1_000;

export const ElapsedSince = ({ startedAt }: Props) => {
  const now = useNow(TICK_MS);
  return (
    <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
      {formatDuration({ durationMs: Math.max(0, now - startedAt) })}
    </span>
  );
};
