import type { ComponentProps } from 'react';
import type { IconGlyph } from '../icons';
import { cn } from '../cn';
import { DISABLED } from '../disabledStyle';
import { FOCUS_RING } from '../focusRing';
import { PRESS_MOTION } from '../pressMotion';
import { ICON_SIZE, iconWeightOf } from '../iconSize';
import { tintClasses, type Tone } from '../tint';
import { BUSY } from '../busyStyle';
import { busyClickOf } from '../busyClickOf';
import { busyKeyDownOf } from '../busyKeyDownOf';
import { StatusDot } from './StatusDot';
import { Tooltip, type TooltipSide } from './Tooltip';

export type IconButtonSize = 'xs' | 'sm' | 'md';

export type IconButtonProps = Omit<ComponentProps<'button'>, 'type' | 'children' | 'title'> & {
  icon: IconGlyph;
  label: string;
  tooltip?: string;
  shortcut?: string;
  tooltipSide?: TooltipSide;
  isTooltipSuppressed?: boolean;
  size?: IconButtonSize;
  iconSize?: number;
  busy?: boolean;
  tone?: Tone;
  mark?: 'dot';
  variant?: 'outline' | 'ghost';
  type?: 'button' | 'submit' | 'reset';
};

export const ICON_BUTTON_SIZE_CLASSES = {
  xs: 'size-6',
  sm: 'size-7',
  md: 'size-8',
} as const satisfies Record<IconButtonSize, string>;

export const ICON_BUTTON_GLYPH = {
  xs: ICON_SIZE.row,
  sm: ICON_SIZE.control,
  md: ICON_SIZE.control,
} as const satisfies Record<IconButtonSize, number>;

const toneClasses = (tone: Tone, variant: 'outline' | 'ghost'): string => {
  const tint = tintClasses(tone);
  if (variant === 'ghost') {
    return cn(tint.text, tint.hoverBg);
  }
  return cn(tint.borderSoft, tint.text, tint.hoverBorder, tint.hoverBg);
};

export const IconButton = ({
  icon: Icon,
  label,
  tooltip,
  shortcut,
  tooltipSide,
  isTooltipSuppressed = false,
  size = 'sm',
  iconSize,
  busy = false,
  tone = 'neutral',
  mark,
  variant = 'ghost',
  type = 'button',
  disabled = false,
  className,
  onClick,
  onKeyDown,
  ...rest
}: IconButtonProps) => {
  return (
    <Tooltip
      content={tooltip ?? label}
      shortcut={shortcut}
      side={tooltipSide}
      isSuppressed={isTooltipSuppressed}
    >
      <button
        type={type}
        aria-label={label}
        disabled={disabled === true && !busy}
        data-size={size}
        data-mark={mark}
        data-variant={variant}
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center rounded-full',
          ICON_BUTTON_SIZE_CLASSES[size],
          'text-muted-foreground',
          PRESS_MOTION,
          variant === 'outline'
            ? 'material-lens border border-border-soft hover:border-border hover:bg-hover'
            : 'material-lens-quiet border border-transparent hover:bg-hover',
          'hover:text-foreground disabled:hover:bg-transparent',
          FOCUS_RING,
          tone !== 'neutral' && toneClasses(tone, variant),
          disabled === true && !busy && DISABLED,
          busy && BUSY,
          className,
        )}
        onClick={busyClickOf({ isBusy: busy, onClick })}
        onKeyDown={busyKeyDownOf({ isBusy: busy, onKeyDown })}
        {...rest}
        aria-busy={busy ? true : rest['aria-busy']}
        aria-disabled={busy ? true : rest['aria-disabled']}
      >
        <Icon
          size={iconSize ?? ICON_BUTTON_GLYPH[size]}
          weight={iconWeightOf({ size: iconSize ?? ICON_BUTTON_GLYPH[size] })}
          aria-hidden
          className="shrink-0"
        />
        {mark === 'dot' ? (
          <StatusDot tone="unread" size="sm" className="absolute right-1 top-1" />
        ) : null}
      </button>
    </Tooltip>
  );
};
