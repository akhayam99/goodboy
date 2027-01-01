import { useNow } from '../hooks/useNow';
import { formatDuration } from '../utils/time/formatDuration';

type Props = {
  readonly startedAt: number;
};

const TICK_MS = 1_000;

export const ElapsedSince = ({ startedAt }: Props) => {
  const now = useNow(TICK_MS);
  return (
    <span role="timer" className="shrink-0 text-meta tabular-nums text-faint-foreground">
      {formatDuration({ durationMs: Math.max(0, now - startedAt) })}
    </span>
  );
};
