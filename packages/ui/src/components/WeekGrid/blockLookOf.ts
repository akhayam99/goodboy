import type { WeekGridPhase, WeekGridReply } from './types';

export type BlockLook = {
  readonly className: string;
  readonly background: string | null;
  readonly isStruck: boolean;
  readonly labelClassName: string;
};

type Params = {
  readonly phase: WeekGridPhase;
  readonly reply: WeekGridReply;
  readonly color: string;
};

const MUTED = 'border-border-soft text-muted-foreground hover:border-border';
const LABEL_MUTED = 'text-muted-foreground';

type MixParams = {
  readonly tone: string;
  readonly share: number;
};

const mixOf = ({ tone, share }: MixParams): string =>
  `color-mix(in oklch, ${tone} ${share}%, var(--color-background))`;

export const blockLookOf = ({ phase, reply, color }: Params): BlockLook => {
  if (reply === 'cancelled') {
    return {
      className: 'border-transparent text-muted-foreground',
      background: 'transparent',
      isStruck: true,
      labelClassName: LABEL_MUTED,
    };
  }
  if (reply === 'declined') {
    return {
      className: MUTED,
      background: 'transparent',
      isStruck: true,
      labelClassName: LABEL_MUTED,
    };
  }
  if (phase === 'past') {
    return {
      className: MUTED,
      background: 'transparent',
      isStruck: false,
      labelClassName: LABEL_MUTED,
    };
  }
  if (phase === 'live') {
    return {
      className: 'border-primary text-foreground ring-1 ring-inset ring-primary',
      background: mixOf({ tone: 'var(--color-primary)', share: 11 }),
      isStruck: false,
      labelClassName: 'text-primary',
    };
  }
  if (phase === 'soon') {
    return {
      className:
        'border-warning-edge text-foreground shadow-[0_0_0_3px_color-mix(in_oklch,var(--color-warning)_14%,transparent)]',
      background: mixOf({ tone: 'var(--color-warning)', share: 9 }),
      isStruck: false,
      labelClassName: 'text-warning',
    };
  }
  if (reply === 'waiting') {
    return {
      className: 'border-primary text-foreground',
      background: 'var(--color-background)',
      isStruck: false,
      labelClassName: 'text-primary',
    };
  }
  if (reply === 'maybe') {
    return {
      className: 'border-dashed border-border text-foreground hover:border-faint-foreground',
      background: mixOf({ tone: color, share: 16 }),
      isStruck: false,
      labelClassName: LABEL_MUTED,
    };
  }
  return {
    className: 'border-border-soft text-foreground hover:border-border',
    background: mixOf({ tone: color, share: 16 }),
    isStruck: false,
    labelClassName: LABEL_MUTED,
  };
};
