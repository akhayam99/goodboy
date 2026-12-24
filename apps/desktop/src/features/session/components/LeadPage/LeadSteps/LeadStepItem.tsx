import { Button, Tooltip, cn } from '@goodboy/ui';
import { LeadStepMark } from './LeadStepMark';
import type { StepLine } from './stepLinesOf';

type Props = {
  readonly line: StepLine;
};

const NAME_TONE = {
  done: 'text-foreground',
  running: 'text-foreground',
  attention: 'text-foreground',
  skipped: 'text-faint-foreground',
  dropped: 'text-faint-foreground',
  queued: 'text-muted-foreground',
  added: 'text-foreground',
} as const satisfies Readonly<Record<StepLine['state'], string>>;

export const LeadStepItem = ({ line }: Props) => {
  const name = (
    <span className={cn('min-w-0 truncate text-meta', NAME_TONE[line.state])}>{line.name}</span>
  );
  return (
    <li data-step-state={line.state} className="flex max-w-60 shrink-0 items-center gap-2">
      <LeadStepMark state={line.state} />
      <span className="flex min-w-0 items-baseline gap-1">
        <span className="shrink-0 text-chip tabular-nums text-faint-foreground">
          {line.ordinal}
        </span>
        {line.reason === null ? (
          name
        ) : (
          <Tooltip content={line.reason}>
            <Button
              variant="quiet"
              size="xs"
              aria-label={`${line.name}. ${line.reason}`}
              className="h-5 min-w-0 px-0 underline decoration-faint-foreground decoration-dotted underline-offset-4"
            >
              {name}
            </Button>
          </Tooltip>
        )}
      </span>
    </li>
  );
};
