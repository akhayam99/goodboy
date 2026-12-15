import type { ReactNode } from 'react';
import type { PlanStep } from '../../../commands/plan';
import { stepLookOf } from '../../stepLookOf';
import { StepGlyph } from './StepGlyph';

type Props = {
  readonly step: PlanStep;
  readonly meta: string | null;
  readonly action: ReactNode;
  readonly children?: ReactNode;
};

export const StepRow = ({ step, meta, action, children }: Props) => {
  const look = stepLookOf({ status: step.status });
  return (
    <li data-voice-step={step.status} className="flex min-w-0 flex-col gap-default py-2">
      <div className="flex min-h-8 min-w-0 items-center gap-tight">
        <span className="w-4 shrink-0 text-meta tabular-nums text-faint-foreground">
          {step.index + 1}
        </span>
        <StepGlyph status={step.status} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-ui text-foreground">
            {step.describe ?? step.commandId}
          </span>
          {meta === null ? null : (
            <span className="truncate text-meta text-muted-foreground">{meta}</span>
          )}
        </span>
        {action}
        <span className={`w-20 shrink-0 text-right text-meta ${look.className}`}>{look.word}</span>
      </div>
      {children}
    </li>
  );
};
