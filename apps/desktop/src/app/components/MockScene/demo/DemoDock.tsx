import { X } from '@goodboy/ui/icons';
import { Button, IconButton } from '@goodboy/ui';
import { DemoEmphasis } from './DemoEmphasis';
import type { CoachMark } from './DemoCoachMark';
import type { OffscreenHint } from './useDemoHints';

type Props = {
  readonly coach: CoachMark | undefined;
  readonly offscreen: OffscreenHint | undefined;
  readonly working: string | undefined;
  readonly instruction: string | undefined;
  readonly onHide: () => void;
  readonly onOffer: () => void;
  readonly onReveal: () => void;
};

const SHELL = 'flex h-16 w-full shrink-0 items-center justify-center';
const CARD =
  'flex h-full w-full max-w-xl items-center gap-3 rounded-lg border border-border bg-background px-3';

export const DemoDock = ({
  coach,
  offscreen,
  working,
  instruction,
  onHide,
  onOffer,
  onReveal,
}: Props) => {
  if (coach !== undefined) {
    return (
      <div className={SHELL}>
        <div role="note" aria-label="Hint" data-testid="demo-dock" className={CARD}>
          {coach.offer === undefined ? (
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="text-ui text-foreground">{coach.copy}</p>
              {coach.isWarning ? (
                <p className="text-meta text-muted-foreground">
                  Follow the outlined control first.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="text-meta text-muted-foreground">{coach.offer.eyebrow}</p>
              <p className="text-ui text-foreground">{coach.offer.title}</p>
              <p className="text-meta text-muted-foreground">{coach.offer.note}</p>
            </div>
          )}
          {coach.offer === undefined ? null : (
            <Button size="sm" variant="primary" onClick={onOffer}>
              {coach.offer.label}
            </Button>
          )}
          <IconButton icon={X} label="Dismiss hint" shortcut="Esc" size="xs" onClick={onHide} />
        </div>
      </div>
    );
  }
  if (offscreen !== undefined) {
    return (
      <div className={SHELL}>
        <div role="note" aria-label="Hint" data-testid="demo-dock" className={CARD}>
          <p className="min-w-0 flex-1 text-ui text-foreground">{offscreen.copy}</p>
          <Button size="xs" variant="primary" onClick={onReveal}>
            Show control
          </Button>
          <IconButton icon={X} label="Dismiss hint" shortcut="Esc" size="xs" onClick={onHide} />
        </div>
      </div>
    );
  }
  const line = working ?? instruction;
  return (
    <div className={SHELL}>
      {line === undefined || line === '' ? null : (
        <div
          role={working === undefined ? undefined : 'status'}
          data-testid="demo-dock"
          className={CARD}
        >
          <p data-testid="demo-instruction" className="min-w-0 flex-1 text-ui text-foreground">
            <DemoEmphasis text={line} />
          </p>
        </div>
      )}
    </div>
  );
};
