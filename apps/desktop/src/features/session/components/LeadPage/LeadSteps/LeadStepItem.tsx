import { useEffect, useRef } from 'react';
import { Button, Tooltip, TruncatedText, appScrollIntoView, cn } from '@goodboy/ui';
import { LeadStepMark } from './LeadStepMark';
import type { StepLine } from './stepLinesOf';

type Props = {
  readonly line: StepLine;
  readonly isCurrent: boolean;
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

export const LeadStepItem = ({ line, isCurrent }: Props) => {
  const itemRef = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    if (!isCurrent) {
      return;
    }
    appScrollIntoView({ element: itemRef.current, block: 'nearest' });
  }, [isCurrent]);
  const nameClass = cn('min-w-0 text-meta', NAME_TONE[line.state]);
  return (
    <li
      ref={itemRef}
      data-step-state={line.state}
      className="flex max-w-60 shrink-0 items-center gap-2"
    >
      <LeadStepMark state={line.state} />
      <span className="flex min-w-0 items-baseline gap-1">
        <span className="shrink-0 text-chip tabular-nums text-faint-foreground">
          {line.ordinal}
        </span>
        {line.reason === null ? (
          <TruncatedText isFocusable className={nameClass}>
            {line.name}
          </TruncatedText>
        ) : (
          <Tooltip content={line.reason}>
            <Button
              variant="fact"
              size="xs"
              isFlush
              aria-label={`${line.name}. ${line.reason}`}
              className="min-w-0"
            >
              <span className={cn('truncate', nameClass)}>{line.name}</span>
            </Button>
          </Tooltip>
        )}
      </span>
    </li>
  );
};
