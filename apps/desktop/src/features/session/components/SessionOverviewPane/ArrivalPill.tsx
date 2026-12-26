import { ArrowUp } from '@goodboy/ui/icons';
import { Button, FLOATING_SURFACE, ICON_SIZE, StatusDot, cn } from '@goodboy/ui';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import type { ArrivalKind } from './arrivalKind';

type Props = {
  readonly kind: ArrivalKind;
  readonly hold: PointerHold;
  readonly onShow: () => void;
};

const WORDS = {
  failure: 'The last action failed',
  question: 'A question waits for you',
  'needs-you': 'Something new needs you',
  step: 'There is a new next step',
  work: 'An agent started to work',
} as const satisfies Readonly<Record<ArrivalKind, string>>;

const TONE = {
  failure: 'danger',
  question: 'warning',
  'needs-you': 'warning',
  step: 'neutral',
  work: 'info',
} as const satisfies Readonly<Record<ArrivalKind, string>>;

export const ArrivalPill = ({ kind, hold, onShow }: Props) => (
  <div
    role="status"
    data-overview-arrival={kind}
    className="pointer-events-none sticky top-2 z-10 flex h-0 justify-center"
  >
    <span
      data-overview-section="activity"
      {...hold.handlers}
      className={cn(FLOATING_SURFACE, 'pointer-events-auto h-fit')}
    >
      <Button variant="ghost" size="md" onClick={onShow} className="rounded-lg font-normal">
        <StatusDot tone={TONE[kind]} size="sm" />
        {WORDS[kind]}
        <ArrowUp size={ICON_SIZE.control} aria-hidden className="text-muted-foreground" />
      </Button>
    </span>
  </div>
);
