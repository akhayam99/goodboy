import { ArrowDown, ArrowUp } from '@goodboy/ui/icons';
import { Button, FLOATING_SURFACE, ICON_SIZE, StatusDot, appScrollIntoView, cn } from '@goodboy/ui';
import { PUSH_ASK_ATTRIBUTE, type OffscreenPushAsk } from '../useOffscreenPushAsk';

type Props = {
  readonly ask: OffscreenPushAsk;
  readonly scroller: HTMLElement | null;
};

export const PushWaitingPill = ({ ask, scroller }: Props) => {
  const Arrow = ask.isAbove ? ArrowUp : ArrowDown;
  const jump = () => {
    const anchor = scroller?.querySelector(`[${PUSH_ASK_ATTRIBUTE}]`) ?? null;
    appScrollIntoView({ element: anchor, behavior: 'smooth', block: 'center' });
    anchor?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true });
  };

  return (
    <Button
      variant="secondary"
      size="sm"
      data-push-waiting-pill=""
      onClick={jump}
      className={cn(
        FLOATING_SURFACE,
        'pointer-events-auto absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full',
      )}
    >
      <StatusDot tone="warning" size="sm" />
      {ask.isForce ? 'Force push waiting' : 'Push waiting'}
      <Arrow size={ICON_SIZE.row} aria-hidden className="text-muted-foreground" />
    </Button>
  );
};
