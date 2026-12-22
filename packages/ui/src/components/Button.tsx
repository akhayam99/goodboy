import type { ComponentProps } from 'react';
import { cn } from '../cn';
import { FOCUS_RING } from '../focusRing';
import { PRESS_MOTION } from '../pressMotion';
import { BUSY, BUSY_FLUSH, BUSY_ON_EDGE, BUSY_ON_FILL } from '../busyStyle';
import { busyClickOf } from '../busyClickOf';
import { busyKeyDownOf } from '../busyKeyDownOf';

export type ButtonVariant =
  'primary' | 'secondary' | 'ghost' | 'danger' | 'quiet' | 'ghost-danger' | 'setting' | 'fact';
export type ButtonSize = 'xs' | 'sm' | 'md';
export type ButtonIntent = 'primary' | 'neutral' | 'caution' | 'destructive';

type ToneIntent = 'caution' | 'destructive';
type ToneLook = 'filled' | 'outline' | 'quiet';

export type ButtonProps = Omit<ComponentProps<'button'>, 'type'> & {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  size?: ButtonSize;
  type?: 'button' | 'submit' | 'reset';
  isBusy?: boolean;
  isFlush?: boolean;
  busyLabel?: string;
};

export const BUTTON_VARIANT_CLASSES = {
  primary:
    'material-lens bg-primary-solid text-on-primary hover:bg-primary-solid-hover disabled:bg-fill disabled:text-disabled-foreground [&_svg]:text-current',
  secondary:
    'material-lens bg-button-secondary text-foreground shadow-button-secondary hover:bg-hover border-border disabled:bg-fill disabled:text-disabled-foreground disabled:shadow-none',
  ghost:
    'material-lens-quiet border-0 text-foreground hover:bg-hover disabled:bg-transparent disabled:text-disabled-foreground',
  quiet:
    'material-lens-quiet border-0 text-muted-foreground hover:bg-hover hover:text-foreground disabled:bg-transparent disabled:text-disabled-foreground',
  danger:
    'material-lens bg-danger-solid text-on-danger hover:bg-danger-solid-hover disabled:bg-fill disabled:text-disabled-foreground [&_svg]:text-current',
  'ghost-danger':
    'border-0 text-danger hover:bg-danger-subtle disabled:bg-transparent disabled:text-disabled-foreground [&_svg]:text-current',
  setting:
    'material-lens-quiet font-normal text-foreground hover:border-border hover:bg-hover focus-visible:border-border disabled:text-disabled-foreground',
  fact: 'border-0 font-normal text-muted-foreground underline decoration-faint-foreground decoration-dotted underline-offset-4 hover:bg-hover hover:text-foreground aria-expanded:bg-hover aria-expanded:text-foreground disabled:text-disabled-foreground disabled:no-underline',
} as const satisfies Record<ButtonVariant, string>;

export const BUTTON_SIZE_CLASSES = {
  xs: 'h-6 gap-1 px-2 text-meta',
  sm: 'h-7 gap-2 px-3 text-meta',
  md: 'h-8 gap-2 px-3 text-body',
} as const satisfies Record<ButtonSize, string>;

export const BUTTON_FLUSH_CLASS =
  'relative isolate px-0 before:absolute before:-inset-x-2 before:inset-y-0 before:-z-10 before:rounded-md in-data-[material=glass]:before:rounded-full hover:bg-none hover:bg-transparent hover:before:bg-hover';

export const BUTTON_INTENT_CLASSES = {
  caution: {
    filled:
      'material-lens bg-warning-solid text-on-warning hover:bg-warning-solid-hover disabled:bg-fill disabled:text-disabled-foreground [&_svg]:text-current',
    outline:
      'material-lens material-tint bg-transparent text-warning border-warning-edge hover:bg-warning-subtle disabled:border-border disabled:bg-transparent disabled:text-disabled-foreground [&_svg]:text-current',
    quiet:
      'material-lens-quiet border-0 text-warning hover:bg-warning-subtle disabled:bg-transparent disabled:text-disabled-foreground [&_svg]:text-current',
  },
  destructive: {
    filled:
      'material-lens bg-danger-solid text-on-danger hover:bg-danger-solid-hover disabled:bg-fill disabled:text-disabled-foreground [&_svg]:text-current',
    outline:
      'material-lens material-tint bg-transparent text-danger border-danger-edge hover:bg-danger-subtle disabled:border-border disabled:bg-transparent disabled:text-disabled-foreground [&_svg]:text-current',
    quiet:
      'material-lens-quiet border-0 text-danger hover:bg-danger-subtle disabled:bg-transparent disabled:text-disabled-foreground [&_svg]:text-current',
  },
} as const satisfies Record<ToneIntent, Record<ToneLook, string>>;

type ButtonClassParams = {
  readonly variant: ButtonVariant;
  readonly size: ButtonSize;
  readonly intent?: ButtonIntent;
  readonly hasOwnShape?: boolean;
};

type ShapeParams = {
  readonly className: string | undefined;
};

const OWN_SHAPE = /(?:^|\s)rounded-/;

const hasOwnShapeOf = ({ className }: ShapeParams): boolean =>
  className !== undefined && OWN_SHAPE.test(className);

type ToneLookParams = {
  readonly variant: ButtonVariant;
};

const toneLookOf = ({ variant }: ToneLookParams): ToneLook => {
  if (variant === 'primary' || variant === 'danger') {
    return 'filled';
  }
  if (variant === 'secondary' || variant === 'setting') {
    return 'outline';
  }
  return 'quiet';
};

const variantClassesOf = ({ variant, intent }: Pick<ButtonClassParams, 'variant' | 'intent'>) => {
  if (intent === 'caution' || intent === 'destructive') {
    return BUTTON_INTENT_CLASSES[intent][toneLookOf({ variant })];
  }
  if (intent === 'neutral' && variant === 'primary') {
    return BUTTON_VARIANT_CLASSES.secondary;
  }
  return BUTTON_VARIANT_CLASSES[variant];
};

type BusyLookParams = {
  readonly variant: ButtonVariant;
  readonly intent: ButtonIntent | undefined;
  readonly isFlush: boolean;
};

const busyLookOf = ({ variant, intent, isFlush }: BusyLookParams): string => {
  if (isFlush) {
    return BUSY_FLUSH;
  }
  const look = toneLookOf({ variant });
  if (look === 'quiet') {
    return BUSY;
  }
  return look === 'filled' && intent !== 'neutral' ? BUSY_ON_FILL : BUSY_ON_EDGE;
};

export const buttonClasses = ({
  variant,
  size,
  intent,
  hasOwnShape = false,
}: ButtonClassParams): string =>
  cn(
    'relative inline-flex items-center justify-center whitespace-nowrap rounded-md border border-transparent font-medium disabled:pointer-events-none',
    FOCUS_RING,
    PRESS_MOTION,
    variantClassesOf({ variant, intent }),
    BUTTON_SIZE_CLASSES[size],
    !hasOwnShape && 'rounded-full',
  );

export const Button = ({
  variant = 'primary',
  intent,
  size = 'sm',
  type = 'button',
  isBusy = false,
  isFlush = false,
  busyLabel,
  disabled = false,
  className,
  children,
  onClick,
  onKeyDown,
  ...rest
}: ButtonProps) => {
  return (
    <button
      type={type}
      disabled={disabled === true && !isBusy}
      data-size={size}
      data-variant={variant}
      data-intent={intent}
      data-flush={isFlush ? '' : undefined}
      className={cn(
        buttonClasses({ variant, size, intent, hasOwnShape: hasOwnShapeOf({ className }) }),
        isFlush && BUTTON_FLUSH_CLASS,
        isBusy && busyLookOf({ variant, intent, isFlush }),
        className,
      )}
      onClick={busyClickOf({ isBusy, onClick })}
      onKeyDown={busyKeyDownOf({ isBusy, onKeyDown })}
      {...rest}
      aria-busy={isBusy ? true : rest['aria-busy']}
      aria-disabled={isBusy ? true : rest['aria-disabled']}
    >
      {isBusy ? (busyLabel ?? children) : children}
    </button>
  );
};
