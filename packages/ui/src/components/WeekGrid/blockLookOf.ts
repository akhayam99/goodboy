import type { WeekGridPhase, WeekGridReply } from './types';

export type BlockLook = {
  readonly className: string;
  readonly hasOutline: boolean;
  readonly background: string | null;
  readonly backgroundImage: string | null;
  readonly selectedBackground: string | null;
  readonly barColor: string;
  readonly barOpacity: number;
  readonly isStruck: boolean;
  readonly labelClassName: string;
  readonly timeClassName: string;
};

type Params = {
  readonly phase: WeekGridPhase;
  readonly reply: WeekGridReply;
  readonly color: string;
};

const MUTED_BAR = 'var(--color-faint-foreground)';
const LABEL_MUTED = 'text-muted-foreground';
const TIME_QUIET = 'text-muted-foreground';
const SOLID_BAR = 1;
const PAST_BAR = 0.55;

type MixParams = {
  readonly tone: string;
  readonly share: string;
};

const mixOf = ({ tone, share }: MixParams): string =>
  `color-mix(in oklch, ${tone} ${share}, var(--color-background))`;

type StripeParams = {
  readonly color: string;
};

const stripesOf = ({ color }: StripeParams): string =>
  `repeating-linear-gradient(135deg, color-mix(in oklch, ${color} 26%, transparent) 0, color-mix(in oklch, ${color} 26%, transparent) 2px, transparent 2px, transparent 7px)`;

export const blockLookOf = ({ phase, reply, color }: Params): BlockLook => {
  if (reply === 'cancelled' || reply === 'declined') {
    return {
      className: 'text-muted-foreground',
      hasOutline: false,
      background: 'transparent',
      backgroundImage: null,
      selectedBackground: null,
      barColor: MUTED_BAR,
      barOpacity: PAST_BAR,
      isStruck: true,
      labelClassName: LABEL_MUTED,
      timeClassName: 'text-faint-foreground',
    };
  }
  if (phase === 'past') {
    return {
      className: 'text-muted-foreground',
      hasOutline: false,
      background: mixOf({ tone: color, share: 'var(--cal-tint-past)' }),
      backgroundImage: null,
      selectedBackground: mixOf({ tone: color, share: 'var(--cal-tint-selected)' }),
      barColor: color,
      barOpacity: PAST_BAR,
      isStruck: false,
      labelClassName: LABEL_MUTED,
      timeClassName: TIME_QUIET,
    };
  }
  if (phase === 'live') {
    return {
      className: 'text-foreground',
      hasOutline: false,
      background: mixOf({ tone: 'var(--color-primary)', share: '24%' }),
      backgroundImage: null,
      selectedBackground: mixOf({ tone: 'var(--color-primary)', share: '34%' }),
      barColor: 'var(--color-primary)',
      barOpacity: SOLID_BAR,
      isStruck: false,
      labelClassName: 'text-primary',
      timeClassName: 'text-primary',
    };
  }
  if (phase === 'soon') {
    return {
      className: 'text-foreground',
      hasOutline: false,
      background: mixOf({ tone: 'var(--color-warning)', share: '22%' }),
      backgroundImage: null,
      selectedBackground: mixOf({ tone: 'var(--color-warning)', share: '32%' }),
      barColor: 'var(--color-warning)',
      barOpacity: SOLID_BAR,
      isStruck: false,
      labelClassName: 'text-warning',
      timeClassName: 'text-warning',
    };
  }
  if (reply === 'waiting' || reply === 'maybe') {
    return {
      className: 'text-foreground',
      hasOutline: true,
      background: 'var(--color-background)',
      backgroundImage: stripesOf({ color }),
      selectedBackground: mixOf({ tone: color, share: 'var(--cal-tint-selected)' }),
      barColor: color,
      barOpacity: SOLID_BAR,
      isStruck: false,
      labelClassName: LABEL_MUTED,
      timeClassName: TIME_QUIET,
    };
  }
  return {
    className: 'text-foreground',
    hasOutline: false,
    background: mixOf({ tone: color, share: 'var(--cal-tint)' }),
    backgroundImage: null,
    selectedBackground: mixOf({ tone: color, share: 'var(--cal-tint-selected)' }),
    barColor: color,
    barOpacity: SOLID_BAR,
    isStruck: false,
    labelClassName: LABEL_MUTED,
    timeClassName: TIME_QUIET,
  };
};
