import { Children, type ReactNode } from 'react';
import type { PlanStep } from '../../../commands/plan';
import { stepLookOf } from '../../stepLookOf';
import { StepGlyph } from './StepGlyph';

type Props = {
  readonly step: Pick<PlanStep, 'index' | 'status'>;
  readonly text: string;
  readonly meta: string | null;
  readonly action: ReactNode;
  readonly children?: ReactNode;
};

export const StepRow = ({ step, text, meta, action, children }: Props) => {
  const look = stepLookOf({ status: step.status });
  return (
    <li
      data-voice-step={step.status}
      className="grid min-w-0 grid-cols-[auto_auto_minmax(0,1fr)_auto_auto] items-center gap-x-tight gap-y-default py-2"
    >
      <span className="col-start-1 flex min-h-8 w-4 items-center text-meta tabular-nums text-faint-foreground">
        {step.index + 1}
      </span>
      <StepGlyph status={step.status} />
      <span className="col-start-3 flex min-w-0 flex-col">
        <span className="truncate text-ui text-foreground">{text}</span>
        {meta === null ? null : (
          <span className="truncate text-meta text-muted-foreground">{meta}</span>
        )}
      </span>
      {action === null ? null : <span className="col-start-4">{action}</span>}
      <span className={`col-start-5 w-20 text-right text-meta ${look.className}`}>{look.word}</span>
      {Children.toArray(children).length === 0 ? null : (
        <div className="col-span-3 col-start-3 min-w-0">{children}</div>
      )}
    </li>
  );
};
