import { StatusDot } from '@goodboy/ui';

type Props = {
  readonly clock: string;
  readonly isRunning: boolean;
};

const TRANSCRIBING_WORD = 'hidden text-muted-foreground @min-[1440px]/topbar:inline';

export const NowTranscribingSegment = ({ clock, isRunning }: Props) => (
  <span className="flex items-center gap-1" data-now-transcribing="">
    <StatusDot tone="danger" size="sm" pulsing={isRunning} />
    <span className="text-row tabular-nums text-foreground">{clock}</span>
    <span className={TRANSCRIBING_WORD}>Transcribing</span>
  </span>
);
