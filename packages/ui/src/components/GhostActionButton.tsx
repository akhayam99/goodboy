import { OptionalTooltip } from './OptionalTooltip';
import type { IconGlyph } from '../icons';
import { cn } from '../cn';
import { FOCUS_RING } from '../focusRing';
import { tintClasses, type Tone } from '../tint';
import { BUSY } from '../busyStyle';
import { busyClickOf } from '../busyClickOf';
import { busyKeyDownOf } from '../busyKeyDownOf';
import { ICON_SIZE } from '../iconSize';

export type GhostActionButtonProps = {
  readonly icon: IconGlyph;
  readonly label: string;
  readonly tone?: Tone;
  readonly pressed?: boolean;
  readonly highlighted?: boolean;
  readonly disabled?: boolean;
  readonly isBusy?: boolean;
  readonly busyLabel?: string;
  readonly title?: string;
  readonly labelClassName?: string;
  readonly ariaLabel?: string;
  readonly onClick: () => void;
};

export const GhostActionButton = ({
  icon: Icon,
  label,
  tone = 'neutral',
  pressed,
  highlighted = false,
  disabled = false,
  isBusy = false,
  busyLabel,
  title,
  labelClassName,
  ariaLabel,
  onClick,
}: GhostActionButtonProps) => {
  const tint = tintClasses(tone);
  const text = isBusy ? (busyLabel ?? label) : label;
  const labelContent =
    labelClassName == null ? text : <span className={labelClassName}>{text}</span>;

  return (
    <OptionalTooltip content={title}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-pressed={pressed}
        aria-busy={isBusy ? true : undefined}
        aria-disabled={isBusy ? true : undefined}
        disabled={disabled === true && !isBusy}
        onClick={busyClickOf({ isBusy, onClick })}
        onKeyDown={busyKeyDownOf({ isBusy, onKeyDown: undefined })}
        className={cn(
          'inline-flex min-h-7 items-center gap-1 rounded-full px-2 text-meta font-semibold transition-colors',
          FOCUS_RING,
          'disabled:pointer-events-none disabled:text-disabled-foreground',
          tone === 'neutral'
            ? 'text-muted-foreground hover:bg-hover hover:text-foreground'
            : cn(tint.text, tint.hoverBg),
          highlighted && cn(tint.bg, tint.text),
          isBusy && BUSY,
        )}
      >
        <Icon size={ICON_SIZE.control} aria-hidden />
        {labelContent}
      </button>
    </OptionalTooltip>
  );
};
