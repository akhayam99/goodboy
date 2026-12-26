import { X } from '@goodboy/ui/icons';
import { Button, IconButton, StatusDot } from '@goodboy/ui';
import { DemoEmphasis } from './DemoEmphasis';
import type { StepLine } from './hints/stepLineOf';
import type { StepNumber } from './hints/stepNumberOf';

type Props = {
  readonly line: StepLine | null;
  readonly step: StepNumber | null;
  readonly isOutlined: boolean;
  readonly isOffscreen: boolean;
  readonly onHide: () => void;
  readonly onReveal: () => void;
};

const SHELL = 'flex h-13 w-full shrink-0 items-center justify-center';
const CARD =
  'flex h-full w-full max-w-xl items-center gap-3 rounded-lg border border-border bg-background px-3';

export const DemoDock = ({ line, step, isOutlined, isOffscreen, onHide, onReveal }: Props) => (
  <div role="status" className={SHELL}>
    {line === null ? null : (
      <div data-testid="demo-dock" data-kind={line.kind} className={CARD}>
        {line.kind === 'press' && step !== null ? (
          <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
            {`${step.number} of ${step.total}`}
          </span>
        ) : (
          <StatusDot tone="primary" pulsing />
        )}
        <p data-testid="demo-instruction" className="min-w-0 flex-1 text-ui text-foreground">
          <DemoEmphasis text={line.text} />
        </p>
        {isOffscreen ? (
          <Button size="xs" variant="primary" onClick={onReveal}>
            Show control
          </Button>
        ) : null}
        {isOutlined || isOffscreen ? (
          <IconButton icon={X} label="Dismiss hint" shortcut="Esc" size="xs" onClick={onHide} />
        ) : null}
      </div>
    )}
  </div>
);
